import { useEffect } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Underline from '@tiptap/extension-underline'

const extensions = [StarterKit, Underline, Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } })]
export default function PolicyEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const editor = useEditor({ extensions, content: value || '<p></p>', onUpdate: ({ editor: current }) => onChange(current.getHTML()), editorProps: { attributes: { class: 'policy-editor-content', 'aria-label': 'Policy content editor' } } })
  useEffect(() => { if (editor && editor.getHTML() !== (value || '<p></p>')) editor.commands.setContent(value || '<p></p>', { emitUpdate: false }) }, [editor, value])
  if (!editor) return null
  const applyLink = () => { const previous = editor.getAttributes('link').href as string | undefined; const href = window.prompt('Enter a URL', previous || 'https://'); if (href === null) return; if (!href.trim()) editor.chain().focus().unsetLink().run(); else editor.chain().focus().setLink({ href }).run() }
  const tools = [
    ['Bold', () => editor.chain().focus().toggleBold().run(), editor.isActive('bold'), <b key="b">B</b>],
    ['Italic', () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic'), <i key="i">I</i>],
    ['Underline', () => editor.chain().focus().toggleUnderline().run(), editor.isActive('underline'), <u key="u">U</u>],
    ['Strike', () => editor.chain().focus().toggleStrike().run(), editor.isActive('strike'), <s key="s">S</s>],
    ['Heading 1', () => editor.chain().focus().toggleHeading({ level: 1 }).run(), editor.isActive('heading', { level: 1 }), 'H1'],
    ['Heading 2', () => editor.chain().focus().toggleHeading({ level: 2 }).run(), editor.isActive('heading', { level: 2 }), 'H2'],
    ['Bulleted list', () => editor.chain().focus().toggleBulletList().run(), editor.isActive('bulletList'), '• List'],
    ['Numbered list', () => editor.chain().focus().toggleOrderedList().run(), editor.isActive('orderedList'), '1. List'],
    ['Quote', () => editor.chain().focus().toggleBlockquote().run(), editor.isActive('blockquote'), '❞'],
    ['Code block', () => editor.chain().focus().toggleCodeBlock().run(), editor.isActive('codeBlock'), '</>'],
    ['Link', applyLink, editor.isActive('link'), '↗ Link'],
  ] as const
  return <div className="policy-editor">
    <div className="policy-editor-toolbar" role="toolbar" aria-label="Text formatting">
      {tools.map(([label, run, active, icon]) => <button key={label} type="button" title={label} aria-label={label} className={active ? 'active' : ''} onMouseDown={(event) => event.preventDefault()} onClick={run}>{icon}</button>)}
      <span className="policy-editor-divider" />
      <button type="button" title="Undo" aria-label="Undo" onMouseDown={(event) => event.preventDefault()} onClick={() => editor.chain().focus().undo().run()}>↶</button>
      <button type="button" title="Redo" aria-label="Redo" onMouseDown={(event) => event.preventDefault()} onClick={() => editor.chain().focus().redo().run()}>↷</button>
    </div>
    <EditorContent editor={editor} />
    <div className="policy-editor-footer">{editor.getText().length} characters · Rich text</div>
  </div>
}
