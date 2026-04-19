import * as vscode from 'vscode';

type LunaConn = 'idle' | 'connected' | 'offline';

type LunaCategory =
  | 'null_handling'
  | 'off_by_one'
  | 'logic_error'
  | 'wrong_type'
  | 'syntax'
  | 'missing_import'
  | string;

class LunaSidebarProvider implements vscode.TreeDataProvider<LunaTreeItem> {
  private _onDidChange = new vscode.EventEmitter<LunaTreeItem | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChange.event;

  connection: LunaConn = 'idle';
  warningCount = 0;
  backendUrl = '';
  userId = '';

  refresh(): void {
    this._syncFromConfig();
    this._onDidChange.fire();
  }

  setPredictResult(conn: LunaConn, warnings: number): void {
    this.connection = conn;
    this.warningCount = warnings;
    this._onDidChange.fire();
  }

  private _syncFromConfig(): void {
    const config = vscode.workspace.getConfiguration('luna');
    this.backendUrl = (config.get<string>('backendUrl') || 'http://localhost:3000').replace(/\/$/, '');
    this.userId = config.get<string>('userId') || 'demo';
  }

  getTreeItem(element: LunaTreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(_element?: LunaTreeItem): LunaTreeItem[] {
    this._syncFromConfig();

    const statusItem = new LunaTreeItem(
      this._statusLabel(),
      vscode.TreeItemCollapsibleState.None
    );
    statusItem.iconPath = new vscode.ThemeIcon(
      this.connection === 'offline' ? 'error' : this.connection === 'connected' ? 'check' : 'info'
    );
    statusItem.tooltip = 'Last /api/ml/predict result';

    const warnItem = new LunaTreeItem(
      `Active warnings: ${this.warningCount}`,
      vscode.TreeItemCollapsibleState.None
    );
    warnItem.iconPath = new vscode.ThemeIcon('warning');
    warnItem.tooltip = 'Diagnostics in the current file (after debounce)';

    const backendItem = new LunaTreeItem(`Backend: ${this._shortUrl(this.backendUrl)}`, vscode.TreeItemCollapsibleState.None);
    backendItem.iconPath = new vscode.ThemeIcon('globe');
    backendItem.tooltip = this.backendUrl;

    const userItem = new LunaTreeItem(`User ID: ${this.userId}`, vscode.TreeItemCollapsibleState.None);
    userItem.iconPath = new vscode.ThemeIcon('account');
    userItem.tooltip = 'Matches LUNA session student id (Settings → luna.userId)';

    const settingsItem = new LunaTreeItem('Configure LUNA…', vscode.TreeItemCollapsibleState.None);
    settingsItem.iconPath = new vscode.ThemeIcon('gear');
    settingsItem.command = {
      command: 'luna.openSettings',
      title: 'Open LUNA settings',
    };

    return [statusItem, warnItem, backendItem, userItem, settingsItem];
  }

  private _statusLabel(): string {
    if (this.connection === 'offline') return 'Status: Offline';
    if (this.connection === 'connected') return 'Status: Connected';
    return 'Status: Waiting…';
  }

  private _shortUrl(url: string): string {
    try {
      const u = new URL(url);
      return u.host + (u.port ? `:${u.port}` : '');
    } catch {
      return url.length > 28 ? `${url.slice(0, 26)}…` : url;
    }
  }
}

class LunaTreeItem extends vscode.TreeItem {
  constructor(
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState
  ) {
    super(label, collapsibleState);
  }
}

function isLunaDiagnostic(d: vscode.Diagnostic): boolean {
  return d.source === 'LUNA Predictor';
}

function getCategory(d: vscode.Diagnostic): LunaCategory {
  return typeof d.code === 'string' ? d.code : '';
}

function explanationFor(category: LunaCategory): string {
  switch (category) {
    case 'null_handling':
      return [
        'This line looks like a nested key access (e.g. `data[\"a\"][\"b\"]`).',
        'If the outer key is missing, the inner lookup throws (KeyError / TypeError).',
        'LUNA flags this when your history shows repeated null/key-access issues.',
      ].join('\n');
    case 'off_by_one':
      return [
        'This line looks like an index that can run past the end of a list/array (e.g. `arr[i+1]`).',
        'If `i` reaches the last valid index, `i+1` is out of bounds (IndexError).',
        'A common safe fix is tightening the loop bounds or adding a guard.',
      ].join('\n');
    case 'missing_import':
      return 'This looks like a symbol that may not be imported in this file. Ensure required modules are imported.';
    case 'wrong_type':
      return 'This suggests an operation with mismatched types (e.g. adding a number to a string). Make types explicit.';
    case 'syntax':
      return 'This suggests a syntax pattern that often breaks parsing (missing colon/paren, etc.). Check structure carefully.';
    case 'logic_error':
      return 'This suggests a logical condition that often behaves differently than intended. Re-check invariants and branches.';
    default:
      return 'LUNA flagged a familiar mistake pattern for your profile. Inspect the highlighted code and consider adding a guard or tightening bounds.';
  }
}

function makeExplainAction(diag: vscode.Diagnostic): vscode.CodeAction {
  const category = getCategory(diag);
  const action = new vscode.CodeAction('LUNA: Explain', vscode.CodeActionKind.QuickFix);
  action.diagnostics = [diag];
  action.command = {
    command: 'luna.explainDiagnostic',
    title: 'Explain LUNA warning',
    arguments: [category, diag.message],
  };
  return action;
}

function makeNullHandlingFix(doc: vscode.TextDocument, diag: vscode.Diagnostic): vscode.CodeAction | null {
  const lineText = doc.lineAt(diag.range.start.line).text;
  // Very specific, deterministic transform:
  //   data["a"]["b"]  ->  (data.get("a", {}) or {}).get("b")
  const m = /(\b\w+\b)\s*\[\s*['"](\w+)['"]\s*\]\s*\[\s*['"](\w+)['"]\s*\]/.exec(lineText);
  if (!m) return null;
  const obj = m[1];
  const k1 = m[2];
  const k2 = m[3];
  const replacement = `(${obj}.get("${k1}", {}) or {}).get("${k2}")`;

  const start = lineText.indexOf(m[0]);
  if (start < 0) return null;

  const range = new vscode.Range(diag.range.start.line, start, diag.range.start.line, start + m[0].length);
  const edit = new vscode.WorkspaceEdit();
  edit.replace(doc.uri, range, replacement);

  const action = new vscode.CodeAction('LUNA: Fix nested dict access (use .get)', vscode.CodeActionKind.QuickFix);
  action.diagnostics = [diag];
  action.edit = edit;
  return action;
}

function makeOffByOneFix(doc: vscode.TextDocument, diag: vscode.Diagnostic): vscode.CodeAction | null {
  const lineIdx = diag.range.start.line;
  if (lineIdx <= 0) return null;
  const cur = doc.lineAt(lineIdx).text;
  const prev = doc.lineAt(lineIdx - 1).text;

  // Match: for i in range(len(arr)):
  const forRe = /^(\s*)for\s+(\w+)\s+in\s+range\(\s*len\(\s*(\w+)\s*\)\s*\)\s*:\s*$/.exec(prev);
  if (!forRe) return null;
  const indent = forRe[1];
  const idxVar = forRe[2];
  const arrVar = forRe[3];

  // Match current line contains: arr[i+1]
  const idxRe = new RegExp(`\\b${arrVar}\\s*\\[\\s*${idxVar}\\s*\\+\\s*1\\s*\\]`);
  if (!idxRe.test(cur)) return null;

  const fixedPrev = `${indent}for ${idxVar} in range(len(${arrVar}) - 1):`;
  const edit = new vscode.WorkspaceEdit();
  edit.replace(doc.uri, doc.lineAt(lineIdx - 1).range, fixedPrev);

  const action = new vscode.CodeAction('LUNA: Fix loop bound (len(arr) - 1)', vscode.CodeActionKind.QuickFix);
  action.diagnostics = [diag];
  action.edit = edit;
  return action;
}

class LunaCodeActions implements vscode.CodeActionProvider {
  static readonly providedCodeActionKinds = [vscode.CodeActionKind.QuickFix];

  provideCodeActions(
    document: vscode.TextDocument,
    _range: vscode.Range | vscode.Selection,
    context: vscode.CodeActionContext
  ): vscode.CodeAction[] {
    const actions: vscode.CodeAction[] = [];
    for (const diag of context.diagnostics) {
      if (!isLunaDiagnostic(diag)) continue;
      const category = getCategory(diag);
      actions.push(makeExplainAction(diag));
      if (category === 'null_handling') {
        const fix = makeNullHandlingFix(document, diag);
        if (fix) actions.push(fix);
      }
      if (category === 'off_by_one') {
        const fix = makeOffByOneFix(document, diag);
        if (fix) actions.push(fix);
      }
    }
    return actions;
  }
}

export function activate(ctx: vscode.ExtensionContext) {
  const sidebar = new LunaSidebarProvider();
  sidebar.refresh();

  const treeView = vscode.window.createTreeView('luna.predictorPanel', {
    treeDataProvider: sidebar,
    showCollapseAll: false,
  });
  ctx.subscriptions.push(treeView);

  ctx.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('luna')) sidebar.refresh();
    })
  );

  ctx.subscriptions.push(
    vscode.commands.registerCommand('luna.refreshPanel', () => sidebar.refresh())
  );

  ctx.subscriptions.push(
    vscode.commands.registerCommand('luna.openSettings', async () => {
      await vscode.commands.executeCommand('workbench.action.openSettings', 'luna');
    })
  );

  ctx.subscriptions.push(
    vscode.commands.registerCommand('luna.explainDiagnostic', async (category?: string, msg?: string) => {
      const cat = typeof category === 'string' ? category : '';
      const header = cat ? `LUNA — ${cat}` : 'LUNA — Explanation';
      const body = explanationFor(cat) + (typeof msg === 'string' && msg ? `\n\nWarning:\n${msg}` : '');
      const doc = await vscode.workspace.openTextDocument({
        language: 'markdown',
        content: `## ${header}\n\n${body}\n`,
      });
      await vscode.window.showTextDocument(doc, { preview: true, viewColumn: vscode.ViewColumn.Beside });
    })
  );

  const diagnostics = vscode.languages.createDiagnosticCollection('luna');
  ctx.subscriptions.push(diagnostics);

  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.text = '$(shield) LUNA';
  statusBar.tooltip = 'LUNA Predictor — real-time mistake detection';
  statusBar.show();
  ctx.subscriptions.push(statusBar);

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const analyse = (doc: vscode.TextDocument) => {
    if (!['python', 'javascript', 'typescript'].includes(doc.languageId)) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {
      const config = vscode.workspace.getConfiguration('luna');
      const backendUrl = (config.get<string>('backendUrl') || 'http://localhost:3000').replace(/\/$/, '');
      const userId = config.get<string>('userId') || 'demo';

      try {
        const res = await fetch(`${backendUrl}/api/ml/predict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_id: userId, code: doc.getText(), language: doc.languageId }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { warnings?: unknown[] };
        const warnings = json.warnings ?? [];

        const diags: vscode.Diagnostic[] = (warnings as Array<Record<string, unknown>>).map((w) => {
          const lineRaw = w.line;
          const lineOneBased = typeof lineRaw === 'number' ? lineRaw : 1;
          const lineIdx = Math.max(0, Math.min(lineOneBased - 1, doc.lineCount - 1));
          const range = doc.lineAt(lineIdx).range;
          const likelihood = typeof w.likelihood === 'number' ? w.likelihood : 0;
          const pct = Math.round(likelihood * 100);
          const message = typeof w.message === 'string' ? w.message : 'Potential issue';
          const d = new vscode.Diagnostic(
            range,
            `LUNA: ${message} (${pct}% likely)`,
            vscode.DiagnosticSeverity.Warning
          );
          d.source = 'LUNA Predictor';
          d.code = typeof w.category === 'string' ? w.category : '';
          return d;
        });

        diagnostics.set(doc.uri, diags);
        statusBar.text =
          diags.length > 0
            ? `$(warning) LUNA: ${diags.length} risk${diags.length !== 1 ? 's' : ''}`
            : `$(shield) LUNA: Clean`;
        sidebar.setPredictResult('connected', diags.length);
      } catch {
        statusBar.text = '$(plug) LUNA: Offline';
        sidebar.setPredictResult('offline', 0);
      }
    }, 1800);
  };

  ctx.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument((e) => analyse(e.document)),
    vscode.window.onDidChangeActiveTextEditor((e) => {
      if (e) analyse(e.document);
    })
  );

  ctx.subscriptions.push(
    vscode.languages.registerCodeActionsProvider(
      [{ language: 'python' }, { language: 'javascript' }, { language: 'typescript' }],
      new LunaCodeActions(),
      { providedCodeActionKinds: LunaCodeActions.providedCodeActionKinds }
    )
  );

  if (vscode.window.activeTextEditor) {
    analyse(vscode.window.activeTextEditor.document);
  }
}

export function deactivate() {}
