import { getNode } from './fs'
import { topWindow, useDesktop, type Win } from './state'
import { FileExplorer } from './FileExplorer'
import { ContactViewer, DocumentViewer, ProjectViewer, ResumeViewer } from './viewers'
import { WindowFrame } from './WindowFrame'

function Content({ win }: { win: Win }) {
  const node = getNode(win.nodeId)
  if (!node) return null
  if (win.kind === 'explorer') return <FileExplorer win={win} />
  switch (node.kind) {
    case 'project':
      return <ProjectViewer projectId={node.ref!} />
    case 'resume':
      return <ResumeViewer />
    case 'contact':
      return <ContactViewer />
    default:
      return <DocumentViewer node={node} />
  }
}

/** Renders every open window in stacking order. In the compact layout only the top window is shown, full-screen. */
export function WindowLayer() {
  const { state } = useDesktop()
  const top = topWindow(state.windows)
  return (
    <div className="winlayer">
      {state.windows.map((w) => {
        const node = getNode(w.nodeId)
        return (
          <WindowFrame key={w.id} win={w} title={node?.name ?? 'Window'} focused={top?.id === w.id} visible={top?.id === w.id}>
            <Content win={w} />
          </WindowFrame>
        )
      })}
    </div>
  )
}
