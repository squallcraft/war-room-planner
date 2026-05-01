"use client";

import { File, Folder } from "lucide-react";

interface TreeNode {
  name: string;
  children: Map<string, TreeNode>;
  isFile: boolean;
}

function buildTree(paths: string[]): TreeNode {
  const root: TreeNode = { name: "", children: new Map(), isFile: false };
  for (const p of paths) {
    const parts = p.split("/");
    let cur = root;
    for (let i = 0; i < parts.length; i++) {
      if (!cur.children.has(parts[i])) {
        cur.children.set(parts[i], {
          name: parts[i],
          children: new Map(),
          isFile: i === parts.length - 1,
        });
      }
      cur = cur.children.get(parts[i])!;
    }
  }
  return root;
}

function sortedChildren(node: TreeNode): TreeNode[] {
  return [...node.children.values()].sort((a, b) => {
    if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
    return a.name.localeCompare(b.name);
  });
}

function TreeItem({ node, depth = 0 }: { node: TreeNode; depth?: number }) {
  const pl = depth * 12;

  if (node.isFile) {
    return (
      <div
        className="flex items-center gap-1.5 py-px text-[11px] text-muted-foreground"
        style={{ paddingLeft: pl }}
      >
        <File className="w-3 h-3 shrink-0 opacity-40" />
        <span className="truncate">{node.name}</span>
      </div>
    );
  }

  const kids = sortedChildren(node);

  return (
    <details open={depth < 1}>
      <summary
        className="flex items-center gap-1.5 py-px cursor-pointer text-[11px] text-foreground/80 hover:text-foreground list-none [&::-webkit-details-marker]:hidden"
        style={{ paddingLeft: pl }}
      >
        <Folder className="w-3 h-3 shrink-0 text-accent/60" />
        <span className="truncate font-medium">{node.name}</span>
      </summary>
      {kids.map((c) => (
        <TreeItem key={c.name} node={c} depth={depth + 1} />
      ))}
    </details>
  );
}

export function RepoTree({ paths }: { paths: string[] }) {
  if (!paths.length) return null;

  const root = buildTree(paths);
  const kids = sortedChildren(root);

  return (
    <div className="max-h-48 overflow-y-auto rounded-lg bg-background/50 border border-border/50 p-2">
      {kids.map((c) => (
        <TreeItem key={c.name} node={c} depth={0} />
      ))}
    </div>
  );
}
