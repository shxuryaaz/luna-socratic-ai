import ReactDiffViewer, { DiffMethod } from 'react-diff-viewer-continued';

const mono =
  'ui-monospace, "JetBrains Mono", "Fira Code", "SF Mono", Menlo, Consolas, monospace';

export default function CodeDiff({
  oldCode,
  newCode,
  visible,
  onClose: _onClose,
}: {
  oldCode: string;
  newCode: string;
  visible: boolean;
  onClose: () => void;
}) {
  if (!visible) return null;

  return (
    <div className="diff-viewer-shell flex h-full min-h-0 flex-col overflow-hidden bg-[#09090b]">
      <div className="custom-scrollbar min-h-0 flex-1 overflow-auto">
        <ReactDiffViewer
          oldValue={oldCode}
          newValue={newCode}
          splitView
          compareMethod={DiffMethod.LINES}
          useDarkTheme
          hideSummary
          extraLinesSurroundingDiff={4}
          leftTitle={
            <span className="font-mono text-[11px] font-medium tracking-wide text-rose-200/90">
              Original
            </span>
          }
          rightTitle={
            <span className="font-mono text-[11px] font-medium tracking-wide text-emerald-200/90">
              Patched
            </span>
          }
          styles={{
            variables: {
              dark: {
                diffViewerBackground: '#09090b',
                diffViewerColor: '#e4e4e7',
                addedBackground: 'rgba(16, 185, 129, 0.16)',
                addedColor: '#fafafa',
                removedBackground: 'rgba(244, 63, 94, 0.16)',
                removedColor: '#fafafa',
                wordAddedBackground: 'rgba(16, 185, 129, 0.42)',
                wordRemovedBackground: 'rgba(244, 63, 94, 0.42)',
                gutterBackground: '#18181b',
                gutterBackgroundDark: '#18181b',
                gutterColor: '#a1a1aa',
                addedGutterBackground: 'rgba(16, 185, 129, 0.1)',
                removedGutterBackground: 'rgba(244, 63, 94, 0.1)',
                addedGutterColor: '#6ee7b7',
                removedGutterColor: '#fda4af',
                emptyLineBackground: '#09090b',
                codeFoldBackground: '#27272a',
                codeFoldGutterBackground: '#27272a',
                codeFoldContentColor: '#a1a1aa',
                highlightBackground: 'rgba(250, 250, 250, 0.06)',
                highlightGutterBackground: '#27272a',
              },
            },
            diffContainer: {
              borderRadius: 0,
              width: '100%',
            },
            splitView: {
              width: '100%',
            },
            column: {
              flex: 1,
              minWidth: 0,
            },
            line: {
              verticalAlign: 'top',
              height: 'auto',
              minHeight: '1.45rem',
            },
            lineContent: {
              verticalAlign: 'top',
            },
            contentText: {
              fontFamily: mono,
              fontSize: '13px',
              lineHeight: 1.55,
              color: '#e4e4e7',
            },
            lineNumber: {
              fontFamily: mono,
              fontSize: '11px',
              color: '#71717a',
              minWidth: '2.75rem',
              paddingLeft: '0.5rem',
              paddingRight: '0.5rem',
              userSelect: 'none',
            },
            gutter: {
              minWidth: '1rem',
              userSelect: 'none',
            },
            marker: {
              color: '#52525b',
              fontSize: '12px',
              width: '22px',
              textAlign: 'center',
              backgroundColor: '#18181b',
              userSelect: 'none',
            },
            emptyGutter: {
              backgroundColor: '#09090b',
            },
            emptyLine: {
              backgroundColor: '#09090b',
            },
            diffAdded: {
              borderLeft: '3px solid rgba(16, 185, 129, 0.65)',
            },
            diffRemoved: {
              borderLeft: '3px solid rgba(244, 63, 94, 0.65)',
            },
            titleBlock: {
              backgroundColor: '#0f0f12',
              borderBottom: '1px solid #27272a',
              padding: '8px 12px',
            },
            codeFold: {
              backgroundColor: '#18181b',
              borderColor: '#3f3f46',
              color: '#a1a1aa',
              fontSize: '11px',
              fontFamily: mono,
            },
            codeFoldGutter: {
              backgroundColor: '#18181b',
            },
          }}
        />
      </div>
    </div>
  );
}
