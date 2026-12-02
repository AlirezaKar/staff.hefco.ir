import { useEffect, useRef, useState } from 'react'
import tinymce, { type Editor } from 'tinymce'
import { useI18n } from '../lib/i18n'
import 'tinymce/icons/default'
import 'tinymce/themes/silver'
import 'tinymce/models/dom'
import 'tinymce/plugins/advlist'
import 'tinymce/plugins/anchor'
import 'tinymce/plugins/autolink'
import 'tinymce/plugins/charmap'
import 'tinymce/plugins/code'
import 'tinymce/plugins/directionality'
import 'tinymce/plugins/fullscreen'
import 'tinymce/plugins/help'
import 'tinymce/plugins/image'
import 'tinymce/plugins/insertdatetime'
import 'tinymce/plugins/link'
import 'tinymce/plugins/lists'
import 'tinymce/plugins/preview'
import 'tinymce/plugins/searchreplace'
import 'tinymce/plugins/table'
import 'tinymce/plugins/visualblocks'
import 'tinymce/plugins/wordcount'
import oxideSkinUrl from 'tinymce/skins/ui/oxide/skin.min.css?url'
import oxideDarkSkinUrl from 'tinymce/skins/ui/oxide-dark/skin.min.css?url'

const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark'

function applyContentTheme(editor: Editor, dark: boolean) {
  const body = editor.getBody()
  if (!body) return
  body.style.backgroundColor = dark ? '#111a17' : '#ffffff'
  body.style.color = dark ? '#e5ece8' : '#253046'
}

export default function PolicyEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const { t, lang } = useI18n()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const editorRef = useRef<Editor | null>(null)
  const onChangeRef = useRef(onChange)
  const lastSent = useRef(value)
  const darkRef = useRef(isDark())
  const [dark, setDark] = useState(isDark)
  onChangeRef.current = onChange
  darkRef.current = dark

  useEffect(() => {
    const obs = new MutationObserver(() => setDark(isDark()))
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])

  // Load the selected TinyMCE skin as a separate local asset (not from a CDN).
  useEffect(() => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = dark ? oxideDarkSkinUrl : oxideSkinUrl
    link.dataset.policyEditorSkin = 'true'
    document.head.appendChild(link)
    if (editorRef.current) applyContentTheme(editorRef.current, dark)
    return () => link.remove()
  }, [dark])

  useEffect(() => {
    const target = textareaRef.current
    if (!target) return
    let cancelled = false
    tinymce
      .init({
        target,
        height: 320,
        menubar: 'file edit view insert format tools table help',
        directionality: lang === 'fa' || lang === 'ar' ? 'rtl' : 'ltr',
        plugins:
          'advlist anchor autolink charmap code directionality fullscreen help image insertdatetime link lists preview searchreplace table visualblocks wordcount',
        toolbar:
          'undo redo | blocks fontfamily fontsize | bold italic underline strikethrough | alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | link image table | removeformat code preview fullscreen help',
        // The project selected TinyMCE's GPL v2-or-later licensing option.
        license_key: 'gpl',
        promotion: false,
        branding: false,
        skin: false,
        content_css: false,
        content_style:
          'body { font-family: -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 14px; line-height: 1.6; } table { border-collapse: collapse; width: 100%; } td, th { border: 1px solid #d1d5db; padding: 6px; } img { max-width: 100%; height: auto; }',
        setup: (editor) => {
          editorRef.current = editor
          editor.on('init', () => applyContentTheme(editor, darkRef.current))
          editor.on('change keyup input', () => {
            const html = editor.getContent()
            lastSent.current = html
            onChangeRef.current(html)
          })
        },
      })
      .then((editors) => {
        if (cancelled) {
          editors.forEach((editor) => editor.remove())
          return
        }
        editorRef.current = editors[0] ?? null
      })
      .catch((error: unknown) => {
        // Keep the source textarea usable if TinyMCE fails to initialise.
        console.error('TinyMCE failed to initialize', error)
      })
    return () => {
      cancelled = true
      const editor = editorRef.current
      if (editor) {
        target.value = editor.getContent()
        editor.remove()
      }
      editorRef.current = null
    }
  }, [])

  // Sync when the parent swaps the value (e.g. opening a different policy).
  useEffect(() => {
    if (value !== lastSent.current) {
      lastSent.current = value
      if (editorRef.current) editorRef.current.setContent(value || '<p></p>')
      else if (textareaRef.current) textareaRef.current.value = value || '<p></p>'
    }
  }, [value])

  return (
    <div className="policy-editor">
      <textarea ref={textareaRef} defaultValue={value || '<p></p>'} aria-label={t('editor_content_label')} />
    </div>
  )
}
