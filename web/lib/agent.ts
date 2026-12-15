/**
 * The web port of the terminal agent (../agent.ts). Same TanStack AI SDK
 * loop and the same four tools, but instead of streaming to stdout and
 * prompting on stdin, everything is reported through callbacks so a route
 * handler can forward it over SSE — and `run_command` approval is answered
 * from the UI via resolveApproval() instead of a terminal [y/N] prompt.
 */
import { exec } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { EventType } from "@ag-ui/core";
import {
  chat,
  maxIterations,
  toolDefinition,
  type ModelMessage,
} from "@tanstack/ai";
import { openaiText } from "@tanstack/ai-openai";
import { z } from "zod";

import { MODEL, type AgentEvent } from "./types";

export { MODEL };

/**
 * The directory the agent's file tools operate in. Defaults to the parent of
 * this web/ folder (the repo root) so the agent sees the same project the
 * terminal agent does.
 */
export const AGENT_ROOT =
  process.env.AGENT_ROOT ??
  (path.basename(process.cwd()) === "web"
    ? path.resolve(process.cwd(), "..")
    : process.cwd());

const SYSTEM_PROMPT = `You are a coding agent running in a web UI on the user's machine.
You can list files, read files, write files, and run shell commands (the user approves each command in the UI).
Use your tools to complete the user's task, then briefly summarize what you did.
Format replies in Markdown: use fenced code blocks with a language tag (e.g. \`\`\`bash) and inline code for commands and paths.
The working directory is ${AGENT_ROOT}.`;

const THINK_PROMPT =
  "Think step by step: reason about the task before answering, then give the final answer.";

export function hasApiKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

const resolvePath = (target: string): string =>
  path.isAbsolute(target) ? target : path.join(AGENT_ROOT, target);

export function listFiles(dir = "."): string {
  const entries = readdirSync(resolvePath(dir), { withFileTypes: true })
    .map((entry) => entry.name + (entry.isDirectory() ? "/" : ""))
    .sort();
  return entries.join("\n") || "(empty directory)";
}

export function readFile(target: string): string {
  return readFileSync(resolvePath(target), "utf-8");
}

export function writeFile(target: string, content: string): string {
  writeFileSync(resolvePath(target), content, "utf-8");
  return `Saved ${target} (${content.length} characters)`;
}

function runCommand(command: string): Promise<string> {
  return new Promise((resolve) => {
    exec(command, { cwd: AGENT_ROOT, timeout: 120_000 }, (error, stdout, stderr) => {
      if (error && error.killed) {
        resolve("Error: command timed out after 120 seconds");
        return;
      }
      const output = (stdout + stderr).trim();
      resolve(output || `(no output, exit code ${error ? error.code : 0})`);
    });
  });
}

// Python's run_tool caught exceptions and returned "Error: ..." to the model.
async function safe(work: () => string | Promise<string>): Promise<string> {
  try {
    return await work();
  } catch (error) {
    return `Error: ${error instanceof Error ? error.message : String(error)}`;
  }
}

// ---------------------------------------------------------------------------
// Command approval registry: run_command awaits a decision that arrives from
// the browser via POST /api/chat/approval (or times out / auto-declines).
// ---------------------------------------------------------------------------

interface PendingApproval {
  command: string;
  settle: (approved: boolean) => void;
  timer: NodeJS.Timeout;
}

const pendingApprovals = new Map<string, PendingApproval>();

export function resolveApproval(id: string, approved: boolean): boolean {
  const entry = pendingApprovals.get(id);
  if (!entry) return false;
  pendingApprovals.delete(id);
  clearTimeout(entry.timer);
  entry.settle(approved);
  return true;
}

function waitForApproval(
  id: string,
  command: string,
  signal: AbortSignal,
  push: (event: AgentEvent) => void,
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let timer: NodeJS.Timeout;
    const settle = (approved: boolean) => {
      pendingApprovals.delete(id);
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      push({ type: "approval_result", id, command, approved });
      resolve(approved);
    };
    const onAbort = () => settle(false);
    timer = setTimeout(() => settle(false), 120_000);
    signal.addEventListener("abort", onAbort, { once: true });
    pendingApprovals.set(id, { command, settle, timer });
  });
}

// ---------------------------------------------------------------------------
// One agent turn: model call(s) + tool executions, reported via hooks.
// ---------------------------------------------------------------------------

export interface TurnHooks {
  /** Streaming text delta from the model. */
  onDelta: (text: string) => void;
  /** Tool calls, approvals, errors — stored and rendered as activity rows. */
  onEvent: (event: AgentEvent) => void;
  /** Aborts the turn (auto-declines pending approvals). */
  signal: AbortSignal;
}

export async function runAgentTurn(
  history: ModelMessage[],
  think: boolean,
  hooks: TurnHooks,
): Promise<{ content: string; events: AgentEvent[] }> {
  const events: AgentEvent[] = [];
  const push = (event: AgentEvent) => {
    events.push(event);
    hooks.onEvent(event);
  };

  const listFilesTool = toolDefinition({
    name: "list_files",
    description: "List the files in a directory. Folders end with /.",
    inputSchema: z.object({
      path: z.string().optional().describe('Directory to list, e.g. "."'),
    }),
  }).server(({ path: dir }) => safe(() => listFiles(dir)));

  const readFileTool = toolDefinition({
    name: "read_file",
    description: "Read a text file and return its contents.",
    inputSchema: z.object({
      path: z.string().describe("Path of the file to read"),
    }),
  }).server(({ path: target }) => safe(() => readFile(target)));

  const writeFileTool = toolDefinition({
    name: "write_file",
    description: "Create or overwrite a text file with the given content.",
    inputSchema: z.object({
      path: z.string().describe("Path of the file to write"),
      content: z.string().describe("Full contents of the file"),
    }),
  }).server(({ path: target, content }) => safe(() => writeFile(target, content)));

  const runCommandTool = toolDefinition({
    name: "run_command",
    description: "Run a shell command and return its output. The user approves it first.",
    inputSchema: z.object({
      command: z.string().describe("The shell command to run"),
    }),
  }).server(async ({ command }) => {
    const id = randomUUID();
    push({ type: "approval_request", id, command });
    const approved = await waitForApproval(id, command, hooks.signal, push);
    if (!approved) return "The user declined to run this command";
    return runCommand(command);
  });

  const stream = chat({
    adapter: openaiText(MODEL),
    messages: history,
    systemPrompts: think ? [SYSTEM_PROMPT, THINK_PROMPT] : [SYSTEM_PROMPT],
    tools: [listFilesTool, readFileTool, writeFileTool, runCommandTool],
    // Same cap as the terminal agent: high enough to never bite, low enough
    // to stop a runaway loop.
    agentLoopStrategy: maxIterations(25),
  });

  let content = "";
  const toolNames = new Map<string, string>();

  for await (const chunk of stream) {
    if (hooks.signal.aborted) throw new Error("Request aborted");
    if (chunk.type === EventType.TEXT_MESSAGE_CONTENT) {
      content += chunk.delta ?? "";
      hooks.onDelta(chunk.delta ?? "");
    } else if (chunk.type === "TOOL_CALL_START") {
      toolNames.set(chunk.toolCallId, chunk.toolCallName);
    } else if (chunk.type === "TOOL_CALL_END") {
      push({
        type: "tool_call",
        id: chunk.toolCallId,
        name: toolNames.get(chunk.toolCallId) ?? chunk.toolCallId,
        args: chunk.input ?? {},
      });
    } else if (chunk.type === EventType.RUN_ERROR) {
      throw new Error(chunk.message);
    }
  }

  return { content, events };
}
