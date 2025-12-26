import * as fs from 'fs';
import * as path from 'path';

import { CodeBlock, FileNode } from '../types';

// @category: core.parsing.annotations, core.parsing.comments
// @summary: Parses file-level annotations and codeblock metadata from source files.
// @note: Keeps parsing line-based and ignores malformed annotations without errors.
type Annotation = {
  key: string;
  value: string;
};

type CommentParseResult = {
  payload: string | null;
  isComment: boolean;
  nextInBlockComment: boolean;
};

const annotationRegex = /^@([a-zA-Z]+)\s*:\s*(\S.*)$/;

function extractAnnotation(payload: string): Annotation | null {
  const match = payload.match(annotationRegex);
  if (!match) {
    return null;
  }

  const key = match[1].toLowerCase();
  const value = match[2].trim();
  if (!value) {
    return null;
  }

  return { key, value };
}

// @codeblock: parse_comment_line
// @summary: Strips supported comment syntax and tracks block comment state.
function parseCommentLine(line: string, inBlockComment: boolean): CommentParseResult {
  if (inBlockComment) {
    let content = line;
    const endIndex = content.indexOf('*/');
    if (endIndex !== -1) {
      content = content.slice(0, endIndex);
      return {
        payload: content.replace(/^\s*\*?/, '').trim() || null,
        isComment: true,
        nextInBlockComment: false,
      };
    }

    return {
      payload: content.replace(/^\s*\*?/, '').trim() || null,
      isComment: true,
      nextInBlockComment: true,
    };
  }

  const trimmed = line.trimStart();
  if (trimmed.startsWith('<!--')) {
    let content = trimmed.slice(4);
    const endIndex = content.indexOf('-->');
    if (endIndex !== -1) {
      content = content.slice(0, endIndex);
    }
    return { payload: content.trim() || null, isComment: true, nextInBlockComment: false };
  }

  if (trimmed.startsWith('/*')) {
    let content = trimmed.slice(2);
    const endIndex = content.indexOf('*/');
    if (endIndex !== -1) {
      content = content.slice(0, endIndex);
      return {
        payload: content.replace(/^\s*\*?/, '').trim() || null,
        isComment: true,
        nextInBlockComment: false,
      };
    }

    return {
      payload: content.replace(/^\s*\*?/, '').trim() || null,
      isComment: true,
      nextInBlockComment: true,
    };
  }

  if (trimmed.startsWith('//')) {
    const content = trimmed.replace(/^\/\/\/?/, '').trimStart();
    return { payload: content.trim() || null, isComment: true, nextInBlockComment: false };
  }

  if (trimmed.startsWith('#')) {
    const content = trimmed.slice(1).trimStart();
    return { payload: content.trim() || null, isComment: true, nextInBlockComment: false };
  }

  if (trimmed.startsWith('--')) {
    const content = trimmed.slice(2).trimStart();
    return { payload: content.trim() || null, isComment: true, nextInBlockComment: false };
  }

  if (trimmed.startsWith(';')) {
    const content = trimmed.slice(1).trimStart();
    return { payload: content.trim() || null, isComment: true, nextInBlockComment: false };
  }

  if (trimmed.startsWith('::')) {
    const content = trimmed.slice(2).trimStart();
    return { payload: content.trim() || null, isComment: true, nextInBlockComment: false };
  }

  if (/^REM(\s+|$)/i.test(trimmed)) {
    const content = trimmed.replace(/^REM\b/i, '').trimStart();
    return { payload: content.trim() || null, isComment: true, nextInBlockComment: false };
  }

  return { payload: null, isComment: false, nextInBlockComment: false };
}

function normalizePath(filePath: string): string {
  return filePath.split(path.sep).join('/');
}

// @codeblock: parse_file_annotations
// @summary: Reads a file, extracts valid annotations, and returns a FileNode or null.
export function parseFileAnnotations(filePath: string, rootPath: string): FileNode | null {
  let rawText = '';
  try {
    rawText = fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }

  const lines = rawText.split(/\r?\n/);
  const fileNotes: string[] = [];
  const categories: string[] = [];
  const categorySet = new Set<string>();
  const codeblocks: CodeBlock[] = [];
  let fileSummary: string | undefined;
  let activeCodeblock: { id: string; summary?: string; notes: string[] } | null = null;
  let inBlockComment = false;

  const finalizeCodeblock = () => {
    if (!activeCodeblock) {
      return;
    }

    if (activeCodeblock.id && activeCodeblock.summary) {
      const codeblock: CodeBlock = {
        id: activeCodeblock.id,
        summary: activeCodeblock.summary,
      };
      if (activeCodeblock.notes.length > 0) {
        codeblock.notes = activeCodeblock.notes;
      }
      codeblocks.push(codeblock);
    }

    activeCodeblock = null;
  };

  for (const line of lines) {
    const { payload, isComment, nextInBlockComment } = parseCommentLine(line, inBlockComment);
    const annotation = payload ? extractAnnotation(payload) : null;

    if (annotation) {
      switch (annotation.key) {
        case 'codeblock':
          finalizeCodeblock();
          activeCodeblock = { id: annotation.value, notes: [] };
          break;
        case 'summary':
          if (activeCodeblock) {
            if (!activeCodeblock.summary) {
              activeCodeblock.summary = annotation.value;
            }
          } else if (!fileSummary) {
            fileSummary = annotation.value;
          }
          break;
        case 'note':
          if (activeCodeblock) {
            activeCodeblock.notes.push(annotation.value);
          } else {
            fileNotes.push(annotation.value);
          }
          break;
        case 'category': {
          if (activeCodeblock) {
            break;
          }

          const values = annotation.value
            .split(',')
            .map((value) => value.trim())
            .filter(Boolean);
          for (const value of values) {
            if (!categorySet.has(value)) {
              categorySet.add(value);
              categories.push(value);
            }
          }
          break;
        }
        default:
          break;
      }
    } else if (!isComment) {
      finalizeCodeblock();
    }

    inBlockComment = nextInBlockComment;
  }

  finalizeCodeblock();

  if (!fileSummary || categories.length === 0) {
    return null;
  }

  const relativePath = normalizePath(path.relative(rootPath, filePath));
  const fileNode: FileNode = {
    path: relativePath,
    summary: fileSummary,
    categories,
  };

  if (fileNotes.length > 0) {
    fileNode.notes = fileNotes;
  }
  if (codeblocks.length > 0) {
    fileNode.codeblocks = codeblocks;
  }

  return fileNode;
}
