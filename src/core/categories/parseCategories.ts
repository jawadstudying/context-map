import * as fs from 'fs';

import { Category } from '../types';

// @category: core.parsing.categories, core.parsing.comments
// @summary: Parses categories.txt annotations into Category definitions.
// @note: Uses line-based comment parsing and silently ignores invalid blocks.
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

type CategoryDraft = {
  name?: string;
  description?: string;
  notes: string[];
};

// @codeblock: parse_categories_file
// @summary: Reads categories.txt and builds a list of valid category definitions.
export function parseCategories(categoriesFilePath: string): Category[] {
  let rawText = '';
  try {
    rawText = fs.readFileSync(categoriesFilePath, 'utf8');
  } catch {
    return [];
  }

  const categories: Category[] = [];
  let current: CategoryDraft | null = null;
  let inBlockComment = false;

  const flushCurrent = () => {
    if (!current) {
      return;
    }

    if (current.name) {
      const category: Category = {
        name: current.name,
        files: [],
      };

      if (current.description) {
        category.description = current.description;
      }
      if (current.notes.length > 0) {
        category.notes = current.notes;
      }

      categories.push(category);
    }

    current = null;
  };

  const lines = rawText.split(/\r?\n/);
  for (const line of lines) {
    const { payload, nextInBlockComment } = parseCommentLine(line, inBlockComment);
    const annotation = payload ? extractAnnotation(payload) : null;

    if (annotation) {
      if (!current) {
        current = { notes: [] };
      }

      switch (annotation.key) {
        case 'name':
          if (current.name) {
            flushCurrent();
            current = { notes: [] };
          }
          current.name = annotation.value;
          break;
        case 'description':
          if (!current.description) {
            current.description = annotation.value;
          }
          break;
        case 'note':
          current.notes.push(annotation.value);
          break;
        default:
          break;
      }
    } else if (!inBlockComment && !nextInBlockComment) {
      flushCurrent();
    }

    inBlockComment = nextInBlockComment;
  }

  flushCurrent();
  return categories;
}
