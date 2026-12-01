import { useEffect, type ReactNode } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Underline from '@tiptap/extension-underline'
import { useI18n, type DictKey } from '../lib/i18n'

const extensions = [StarterKit, Underline, Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } })]
export default function PolicyEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const { t } = useI18n()
  const editor = useEditor({ extensions, content: value || '<p></p>', onUpdate: ({ editor: current }) => onChange(current.getHTML()), editorProps: { attributes: { class: 'policy-editor-content', 'aria-label': t('editor_content_label') } } })
  useEffect(() => { if (editor && editor.getHTML() !== (value || '<p></p>')) editor.commands.setContent(value || '<p></p>', { emitUpdate: false }) }, [editor, value])
  if (!editor) return null
  const applyLink = () => { const previous = editor.getAttributes('link').href as string | undefined; const href = window.prompt(t('editor_enter_url'), previous || 'https://'); if (href === null) return; if (!href.trim()) editor.chain().focus().unsetLink().run(); else editor.chain().focus().setLink({ href }).run() }
  const tools: [DictKey, () => unknown, boolean, ReactNode][] = [
    ['editor_bold', () => editor.chain().focus().toggleBold().run(), editor.isActive('bold'), <b key="b">B</b>],
    ['editor_italic', () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic'), <i key="i">I</i>],
    ['editor_underline', () => editor.chain().focus().toggleUnderline().run(), editor.isActive('underline'), <u key="u">U</u>],
    ['editor_strike', () => editor.chain().focus().toggleStrike().run(), editor.isActive('strike'), <s key="s">S</s>],
    ['editor_heading1', () => editor.chain().focus().toggleHeading({ level: 1 }).run(), editor.isActive('heading', { level: 1 }), 'H1'],
    ['editor_heading2', () => editor.chain().focus().toggleHeading({ level: 2 }).run(), editor.isActive('heading', { level: 2 }), 'H2'],
    ['editor_bullet_list', () => editor.chain().focus().toggleBulletList().run(), editor.isActive('bulletList'), '• List'],
    ['editor_numbered_list', () => editor.chain().focus().toggleOrderedList().run(), editor.isActive('orderedList'), '1. List'],
    ['editor_quote', () => editor.chain().focus().toggleBlockquote().run(), editor.isActive('blockquote'), '❞'],
    ['editor_code_block', () => editor.chain().focus().toggleCodeBlock().run(), editor.isActive('codeBlock'), '</>'],
    ['editor_link', applyLink, editor.isActive('link'), '↗ Link'],
  ]
  return <div className="policy-editor">
    <div className="policy-editor-toolbar" role="toolbar" aria-label={t('editor_toolbar_label')}>
      {tools.map(([label, run, active, icon]) => <button key={label} type="button" title={t(label)} aria-label={t(label)} className={active ? 'active' : ''} onMouseDown={(event) => event.preventDefault()} onClick={run}>{icon}</button>)}
      <span className="policy-editor-divider" />
      <button type="button" title={t('editor_undo')} aria-label={t('editor_undo')} onMouseDown={(event) => event.preventDefault()} onClick={() => editor.chain().focus().undo().run()}>↶</button>
      <button type="button" title={t('editor_redo')} aria-label={t('editor_redo')} onMouseDown={(event) => event.preventDefault()} onClick={() => editor.chain().focus().redo().run()}>↷</button>
    </div>
    <EditorContent editor={editor} />
    <div className="policy-editor-footer">{t('editor_characters').replace('{count}', String(editor.getText().length))}</div>
  </div>
}
