'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Loader2,
  Bold,
  Italic,
  Underline,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link2,
  Image as ImageIcon,
  Palette,
  Eye,
  Edit3,
  Upload,
  Calendar,
  Clock,
  User,
  Tag,
  ExternalLink,
  Columns,
  Maximize2,
  FileText,
  Download,
} from 'lucide-react';
import { renderRichContent } from '@/lib/contentRenderer';

const CATEGORIES = ['Press Release', 'News', 'Announcement', 'Report'];

const PRESET_IMAGES = [
  { label: 'Offshore Hero', url: '/images/news-hero.jpg' },
  { label: 'Refinery Infrastructure', url: '/images/refinery-pipes.jpg' },
  { label: 'Environmental Foliage', url: '/images/plant-foliage.jpg' },
  { label: 'Deepwater Basin', url: '/images/figma/company-hero-bg.jpg' },
];

const COLOR_OPTIONS = [
  { name: 'Impact Green', hex: '#70B83A' },
  { name: 'Impact Teal', hex: '#007580' },
  { name: 'Deep Charcoal', hex: '#141C16' },
  { name: 'Muted Slate', hex: '#6A726A' },
  { name: 'Warm Amber', hex: '#D97706' },
];

interface GalleryImage {
  url: string;
  caption: string;
}

interface PdfAttachment {
  url: string;
  name: string;
  title: string;
}

interface FormData {
  title: string;
  slug: string;
  date: string;
  year: string;
  category: string;
  summary: string;
  coverImage: string;
  contentHtml: string;
  images: GalleryImage[];
  bulletPoints: string[];
  pdfAttachment: PdfAttachment;
  author: string;
  readTime: string;
  featured: boolean;
  order: string;
  status: 'published' | 'scheduled' | 'draft';
  scheduledAtLocal: string;
}

function toLocalDateTimeInput(val?: string | Date | null): string {
  if (!val) return '';
  const d = new Date(val);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const defaultForm: FormData = {
  title: '',
  slug: '',
  date: new Date().toISOString().split('T')[0],
  year: String(new Date().getFullYear()),
  category: 'Press Release',
  summary: '',
  coverImage: '/images/news-hero.jpg',
  contentHtml: '',
  images: [],
  bulletPoints: [],
  pdfAttachment: { url: '', name: '', title: '' },
  author: 'Impact Energies Corporate',
  readTime: '3 min read',
  featured: false,
  order: '0',
  status: 'published',
  scheduledAtLocal: '',
};

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

export default function ArticleFormPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;
  const isNew = id === 'new';

  const [form, setForm] = useState<FormData>(defaultForm);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [autoSlug, setAutoSlug] = useState(isNew);
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [contentViewMode, setContentViewMode] = useState<'split' | 'write' | 'preview'>('split');
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  const editorTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isNew) {
      fetch(`/api/admin/news/${id}`)
        .then((r) => {
          if (r.status === 401) {
            router.push('/admin');
            return null;
          }
          return r.json();
        })
        .then((data) => {
          if (!data || !data.success) {
            router.push('/admin/news');
            return;
          }
          const a = data.article;
          let initialHtml = a.contentHtml || '';
          if (!initialHtml && a.bodyParagraphs && a.bodyParagraphs.length > 0) {
            initialHtml = a.bodyParagraphs
              .map((p: string) => `<p>${p}</p>`)
              .join('\n\n');
          }

          setForm({
            title: a.title || '',
            slug: a.slug || '',
            date: a.date || new Date().toISOString().split('T')[0],
            year: String(a.year || new Date().getFullYear()),
            category: a.category || 'Press Release',
            summary: a.summary || '',
            coverImage: a.coverImage || '/images/news-hero.jpg',
            contentHtml: initialHtml,
            images: a.images || [],
            bulletPoints: a.bulletPoints || [],
            pdfAttachment: {
              url: a.pdfAttachment?.url || '',
              name: a.pdfAttachment?.name || '',
              title: a.pdfAttachment?.title || '',
            },
            author: a.author || 'Impact Energies Corporate',
            readTime: a.readTime || '3 min read',
            featured: a.featured || false,
            order: String(a.order ?? 0),
            status: a.status || 'published',
            scheduledAtLocal: toLocalDateTimeInput(a.scheduledAt),
          });
          setAutoSlug(false);
          setLoading(false);
        })
        .catch(() => {
          setLoading(false);
        });
    }
  }, [id, isNew, router]);

  const set = (key: keyof FormData, value: any) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleTitleChange = (val: string) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: autoSlug ? slugify(val) : prev.slug,
    }));
  };

  // Rich Text Insertion Helper
  const insertFormatting = (prefix: string, suffix: string = '', placeholder: string = 'text') => {
    const textarea = editorTextareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = form.contentHtml;
    const selected = text.substring(start, end) || placeholder;

    const newText = text.substring(0, start) + prefix + selected + suffix + text.substring(end);
    set('contentHtml', newText);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 50);
  };

  const insertColor = (colorHex: string) => {
    insertFormatting(`<span style="color: ${colorHex}">`, '</span>', 'colored text');
    setShowColorPicker(false);
  };

  const insertImageTag = () => {
    const url = prompt('Enter Image URL (e.g. /images/refinery-pipes.jpg or https://...):', '/images/refinery-pipes.jpg');
    if (!url) return;
    const caption = prompt('Enter optional caption for image:', '');
    const imgHtml = `\n<figure class="my-6">\n  <img src="${url}" alt="${caption || 'Article image'}" class="w-full rounded-2xl shadow-sm object-cover" />\n  ${caption ? `<figcaption class="text-xs text-gray-500 mt-2 text-center font-light italic">${caption}</figcaption>` : ''}\n</figure>\n`;
    insertFormatting(imgHtml, '', '');
  };

  const insertLink = () => {
    const url = prompt('Enter link URL (e.g. https://...):', 'https://');
    if (!url) return;
    insertFormatting(`<a href="${url}" target="_blank" rel="noopener noreferrer" class="text-[#007580] underline font-medium hover:text-[#70B83A]">`, '</a>', 'link text');
  };

  // Compress large images client-side so base64 payloads stay well under Vercel's 4.5MB limit
  const compressImageIfNeeded = async (file: File): Promise<File> => {
    if (file.size <= 700 * 1024) return file;
    return new Promise((resolve) => {
      const img = new window.Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const MAX_DIM = 1600;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(file);
        ctx.drawImage(img, 0, 0, width, height);
        const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) return resolve(file);
            resolve(new File([blob], file.name, { type: outMime }));
          },
          outMime,
          0.82
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };
      img.src = objectUrl;
    });
  };

  // Image Upload Handler
  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setUploadingCover(true);
    try {
      const file = await compressImageIfNeeded(rawFile);
      const fd = new FormData();
      fd.append('file', file);

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: fd,
      });
      if (res.status === 413) {
        alert('Image is too large for upload (max 4MB). Please choose a smaller image.');
        return;
      }
      const text = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(text);
      } catch {
        alert(`Upload failed (HTTP ${res.status}).`);
        return;
      }
      if (data.success && data.url) {
        set('coverImage', data.url);
      } else {
        alert(data.message || 'Image upload failed.');
      }
    } catch {
      alert('Upload failed due to network error.');
    } finally {
      setUploadingCover(false);
    }
  };

  // Gallery Images Handlers
  const addGalleryImage = () => {
    set('images', [...form.images, { url: '', caption: '' }]);
  };

  const updateGalleryImage = (idx: number, field: 'url' | 'caption', val: string) => {
    const updated = [...form.images];
    updated[idx][field] = val;
    set('images', updated);
  };

  const removeGalleryImage = (idx: number) => {
    set('images', form.images.filter((_, i) => i !== idx));
  };

  // Bullet Points Handlers
  const addBullet = () => set('bulletPoints', [...form.bulletPoints, '']);
  const updateBullet = (idx: number, val: string) => {
    const updated = [...form.bulletPoints];
    updated[idx] = val;
    set('bulletPoints', updated);
  };
  const removeBullet = (idx: number) => {
    set('bulletPoints', form.bulletPoints.filter((_, i) => i !== idx));
  };

  // PDF Upload Handler
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      alert('PDF file is too large (max 3MB). For larger PDFs, please paste a direct URL.');
      return;
    }

    setUploadingPdf(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: fd,
      });
      if (res.status === 413) {
        alert('PDF is too large for upload (max 3MB). Please choose a smaller PDF or paste a URL.');
        return;
      }
      const text = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(text);
      } catch {
        alert(`PDF upload failed (HTTP ${res.status}).`);
        return;
      }
      if (data.success && data.url) {
        set('pdfAttachment', {
          url: data.url,
          name: data.filename || file.name,
          title: form.pdfAttachment.title || file.name.replace(/\.pdf$/i, ''),
        });
      } else {
        alert(data.message || 'PDF upload failed.');
      }
    } catch {
      alert('PDF upload failed due to network error.');
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setError('');

    const tempDiv = typeof window !== 'undefined' ? document.createElement('div') : null;
    let fallbackParagraphs: string[] = [];
    if (tempDiv) {
      tempDiv.innerHTML = form.contentHtml;
      const pElements = tempDiv.querySelectorAll('p');
      if (pElements.length > 0) {
        fallbackParagraphs = Array.from(pElements).map((p) => p.textContent || '').filter(Boolean);
      } else {
        fallbackParagraphs = form.contentHtml.split('\n\n').filter((p) => p.trim());
      }
    }

    if (form.status === 'scheduled' && !form.scheduledAtLocal) {
      setError('Please select a date and time to schedule this post.');
      setSaving(false);
      return;
    }

    const payload = {
      ...form,
      year: parseInt(form.year) || new Date().getFullYear(),
      order: parseInt(form.order) || 0,
      bodyParagraphs: fallbackParagraphs.length > 0 ? fallbackParagraphs : [form.summary],
      bulletPoints: form.bulletPoints.filter((b) => b.trim()),
      images: form.images.filter((img) => img.url.trim()),
      status: form.status,
      scheduledAt:
        form.status === 'scheduled' && form.scheduledAtLocal
          ? new Date(form.scheduledAtLocal).toISOString()
          : null,
    };

    const url = isNew ? '/api/admin/news' : `/api/admin/news/${id}`;
    const method = isNew ? 'POST' : 'PATCH';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.status === 413) {
        setError('Article payload is too large (over 4.5MB). Please use a smaller cover image or fewer embedded images.');
        setSaving(false);
        return;
      }

      const text = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(text);
      } catch {
        setError(`Server error (HTTP ${res.status}). Please try again.`);
        setSaving(false);
        return;
      }

      if (data.success) {
        router.push('/admin/news');
      } else {
        setError(data.message || 'Save failed. Please check inputs and try again.');
        setSaving(false);
      }
    } catch {
      setError('Network error occurred while saving.');
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAF8] flex flex-col items-center justify-center gap-3">
        <Loader2 className="animate-spin text-[#70B83A]" size={32} />
        <p className="text-sm text-gray-500 font-light">Loading article details…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAF8] text-[#141C16] flex flex-col">
      {/* Top brand accent stripe */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#10CFC9] via-[#70B83A] to-[#10CFC9] shrink-0" />

      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200/90 shadow-xs px-6 md:px-10 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/admin/news"
            className="p-2 rounded-xl border border-gray-200 bg-gray-50 text-gray-600 hover:text-[#141C16] hover:bg-gray-100 transition-colors"
            title="Back to dashboard"
          >
            <ArrowLeft size={16} />
          </Link>
          <div>
            <h1 className="text-base font-bold text-[#141C16] leading-none">
              {isNew ? 'Create New Article' : 'Edit Article'}
            </h1>
            <p className="text-xs text-gray-500 font-light mt-1">Impact Energies News &amp; Media CMS</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Tab switcher: Edit vs Live Preview */}
          <div className="inline-flex rounded-xl bg-gray-100 p-1 border border-gray-200">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'editor'
                  ? 'bg-white text-[#141C16] shadow-xs'
                  : 'text-gray-500 hover:text-[#141C16]'
              }`}
            >
              <Edit3 size={13} /> Edit Article
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'preview'
                  ? 'bg-white text-[#70B83A] shadow-xs'
                  : 'text-gray-500 hover:text-[#141C16]'
              }`}
            >
              <Eye size={13} /> Live Preview
            </button>
          </div>

          <button
            onClick={() => handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#70B83A] hover:bg-[#5E942D] text-white font-semibold text-sm rounded-xl transition-colors disabled:opacity-60 shadow-sm cursor-pointer"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            <span>{saving ? 'Publishing…' : 'Save & Publish'}</span>
          </button>
        </div>
      </header>

      {/* VIEW 1: LIVE PREVIEW FULL-PAGE VIEW */}
      {activeTab === 'preview' ? (
        <div className="w-full bg-white flex-1 flex flex-col">
          {/* Live Preview Notification Banner */}
          <div className="bg-[#F0FDF4] border-b border-[#DCFCE7] px-6 py-3.5 flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-2.5 text-sm text-[#2E7D32]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#70B83A] animate-pulse" />
              <span className="font-bold">Live Article Preview Mode:</span>
              <span className="text-gray-600 font-light">
                Viewing full article layout exactly as public visitors will see it.
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('editor')}
                className="px-4 py-1.5 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 transition cursor-pointer"
              >
                ← Return to Editor
              </button>
              <button
                type="button"
                onClick={() => handleSave()}
                disabled={saving}
                className="px-4 py-1.5 bg-[#70B83A] hover:bg-[#5E942D] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
              >
                Save &amp; Publish
              </button>
            </div>
          </div>

          {/* MOCK PUBLIC ARTICLE HERO */}
          <section className="relative w-full min-h-[440px] md:min-h-[500px] flex items-center bg-black overflow-hidden pt-28 pb-16">
            <img
              src={form.coverImage || '/images/news-hero.jpg'}
              alt={form.title || 'Preview'}
              className="absolute inset-0 w-full h-full object-cover opacity-70"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/35" />

            <div className="relative max-w-[1360px] mx-auto px-6 md:px-12 w-full z-10">
              {/* Breadcrumb */}
              <div className="text-[15px] text-gray-300 mb-6 flex flex-wrap items-center gap-2">
                <span>Home</span>
                <span>/</span>
                <span>News &amp; Media</span>
                <span>/</span>
                <span className="text-[#10CFC9] font-medium truncate max-w-xs sm:max-w-md">
                  {form.title || 'Untitled Article'}
                </span>
              </div>

              <div className="max-w-4xl text-white">
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  <span className="inline-block px-3.5 py-1 rounded-full bg-[#10CFC9]/25 text-[#10CFC9] text-xs font-bold uppercase tracking-wider border border-[#10CFC9]/30">
                    {form.category || 'Press Release'}
                  </span>
                  {form.readTime && (
                    <span className="text-gray-300 text-xs flex items-center gap-1.5 font-light">
                      <Clock size={13} />
                      {form.readTime}
                    </span>
                  )}
                </div>

                <h1 className="text-3xl sm:text-4xl md:text-5xl font-extralight tracking-tight leading-[1.15] mb-5 font-sans">
                  {form.title || 'Headline will appear here'}
                </h1>

                <p className="text-base md:text-lg text-gray-200 font-light leading-relaxed max-w-3xl">
                  {form.summary || 'Summary description will appear here...'}
                </p>
              </div>
            </div>
          </section>

          {/* MOCK META BAR */}
          <div className="border-b border-gray-100 bg-[#FCFDFC]">
            <div className="max-w-[1360px] mx-auto px-6 md:px-12 py-4 flex flex-wrap items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-gray-600">
                <ArrowLeft className="w-4 h-4" />
                <span>Back to All News &amp; Media</span>
              </span>

              <div className="flex flex-wrap items-center gap-5 text-xs text-gray-500 font-medium">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#70B83A]" />
                  <span>{form.date}</span>
                </span>
                {form.author && (
                  <span className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#10CFC9]" />
                    <span>{form.author}</span>
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-gray-400" />
                  <span>{form.category || 'Press Release'}</span>
                </span>
              </div>
            </div>
          </div>

          {/* MOCK ARTICLE CONTENT */}
          <section className="w-full bg-white py-14 px-6 md:px-12 flex-1">
            <div className="max-w-[1040px] mx-auto space-y-12">
              {/* Formatted Content */}
              <div
                className="prose prose-lg max-w-none text-gray-800 text-[16px] md:text-[17px] leading-relaxed font-light
                  prose-headings:font-bold prose-headings:text-[#141C16] prose-headings:tracking-tight
                  prose-h2:text-2xl md:prose-h2:text-3xl prose-h2:mt-10 prose-h2:mb-4
                  prose-h3:text-xl md:prose-h3:text-2xl prose-h3:mt-8 prose-h3:mb-3
                  prose-p:my-5
                  prose-strong:font-bold prose-strong:text-[#141C16]
                  prose-em:italic
                  prose-blockquote:border-l-4 prose-blockquote:border-[#70B83A] prose-blockquote:pl-5 prose-blockquote:py-2 prose-blockquote:my-8 prose-blockquote:italic prose-blockquote:bg-[#F0FDF4]/50 prose-blockquote:rounded-r-2xl
                  prose-ul:list-disc prose-ul:pl-6 prose-ul:space-y-2 prose-ul:my-6
                  prose-ol:list-decimal prose-ol:pl-6 prose-ol:space-y-2 prose-ol:my-6
                  prose-li:text-gray-700
                  prose-a:text-[#007580] prose-a:underline hover:prose-a:text-[#70B83A]
                  prose-img:rounded-2xl prose-img:shadow-sm prose-img:my-8"
                dangerouslySetInnerHTML={{
                  __html: renderRichContent(form.contentHtml) || '<p class="text-gray-400 italic">No article content entered yet.</p>',
                }}
              />

              {/* Supporting Gallery Images Preview */}
              {form.images && form.images.length > 0 && (
                <div className="pt-8 border-t border-gray-100">
                  <h3 className="text-xl font-bold text-[#141C16] mb-6">
                    Technical Photographs &amp; Exploration Imagery
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {form.images.map((img, idx) => (
                      <figure
                        key={idx}
                        className="overflow-hidden rounded-2xl bg-gray-50 border border-gray-100 shadow-xs"
                      >
                        <div className="relative w-full aspect-[16/10] bg-gray-200">
                          <img
                            src={img.url}
                            alt={img.caption || `Image ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        {img.caption && (
                          <figcaption className="p-4 text-xs text-gray-600 font-light leading-relaxed border-t border-gray-100">
                            {img.caption}
                          </figcaption>
                        )}
                      </figure>
                    ))}
                  </div>
                </div>
              )}

              {/* PDF Attachment Download Card Preview */}
              {form.pdfAttachment?.url && (
                <div className="p-6 rounded-2xl border border-gray-200 bg-[#FAFBF9] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-[#007580] shrink-0">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-bold text-[#141C16] text-[16px]">
                        {form.pdfAttachment.title || form.pdfAttachment.name || 'Attached Document (PDF)'}
                      </h4>
                      <p className="text-[13px] text-gray-500">
                        {form.pdfAttachment.name || 'Official PDF Document'}
                      </p>
                    </div>
                  </div>
                  <a
                    href={form.pdfAttachment.url}
                    download={form.pdfAttachment.name || 'document.pdf'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-[15px] font-semibold text-white bg-[#007580] hover:bg-[#005B64] transition-colors self-start sm:self-center shadow-xs"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download (PDF)</span>
                  </a>
                </div>
              )}

              {/* Bullet Points Preview */}
              {form.bulletPoints && form.bulletPoints.length > 0 && (
                <div className="p-8 rounded-2xl bg-[#F8FAF8] border border-gray-200/80">
                  <h3 className="text-lg font-bold text-[#141C16] mb-5 uppercase tracking-wide">
                    Key Announcements &amp; Highlights:
                  </h3>
                  <ul className="space-y-3.5">
                    {form.bulletPoints.map((bp, i) => (
                      <li key={i} className="flex items-start gap-3 text-[15px] text-gray-800 leading-relaxed">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#10CFC9] mt-2 shrink-0" />
                        <span>{bp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Preview Footer Actions */}
              <div className="pt-10 border-t border-gray-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('editor')}
                  className="inline-flex items-center gap-2 text-sm font-bold text-[#141C16] hover:text-[#70B83A] transition cursor-pointer"
                >
                  <ArrowLeft size={16} />
                  <span>Return to Editor to make changes</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSave()}
                  disabled={saving}
                  className="px-6 py-2.5 bg-[#70B83A] hover:bg-[#5E942D] text-white font-semibold text-sm rounded-xl transition shadow-sm cursor-pointer"
                >
                  Publish Article Live
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : (
        /* VIEW 2: FORM EDITOR VIEW */
        <main className="flex-1 max-w-[1240px] w-full mx-auto px-6 md:px-10 py-8">
          <form id="article-form" onSubmit={handleSave} className="space-y-7">
            {error && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
                <span className="font-bold">!</span>
                <span>{error}</span>
              </div>
            )}

            {/* 1. Article Details Card */}
            <div className="bg-white border border-gray-200/90 rounded-2xl p-6 md:p-8 shadow-xs space-y-6">
              <div className="border-b border-gray-100 pb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#141C16] uppercase tracking-wider">
                    1. Article Metadata &amp; Publishing Info
                  </h2>
                  <p className="text-xs text-gray-400 font-light mt-0.5">Headline, category, publication date and URL</p>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#F0FDF4] text-[#2E7D32] border border-[#DCFCE7]">
                  Impact Energies
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Title */}
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-2">
                    Headline / Article Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. Impact Energies Completes Strategic Portfolio Restructuring Across South Africa"
                    required
                    className="w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-[#141C16] placeholder-gray-400 text-[15px] focus:outline-none focus:border-[#70B83A] focus:ring-2 focus:ring-[#70B83A]/15 transition font-medium"
                  />
                </div>

                {/* Slug */}
                <div className="md:col-span-2">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Article URL Route (Slug)
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-gray-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoSlug}
                        onChange={(e) => setAutoSlug(e.target.checked)}
                        className="accent-[#70B83A]"
                      />
                      Auto-generate from headline
                    </label>
                  </div>
                  <div className="flex items-center bg-gray-50 border border-gray-300 rounded-xl overflow-hidden focus-within:border-[#70B83A] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#70B83A]/15 transition">
                    <span className="text-gray-500 text-xs px-4 border-r border-gray-300 py-3 font-mono select-none">
                      /news/
                    </span>
                    <input
                      type="text"
                      value={form.slug}
                      onChange={(e) => set('slug', e.target.value)}
                      placeholder="article-slug"
                      className="flex-1 px-3 py-3 bg-transparent text-[#141C16] text-[15px] font-mono focus:outline-none placeholder-gray-400"
                    />
                  </div>
                </div>

                {/* Date */}
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-2">
                    Publication Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => {
                      set('date', e.target.value);
                      set('year', String(new Date(e.target.value).getFullYear()));
                    }}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-[#141C16] text-[15px] focus:outline-none focus:border-[#70B83A] focus:ring-2 focus:ring-[#70B83A]/15 transition"
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-2">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => set('category', e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-[#141C16] text-[15px] focus:outline-none focus:border-[#70B83A] focus:ring-2 focus:ring-[#70B83A]/15 transition font-medium"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Author */}
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-2">
                    Author / Source Byline
                  </label>
                  <input
                    type="text"
                    value={form.author}
                    onChange={(e) => set('author', e.target.value)}
                    placeholder="Impact Energies Corporate"
                    className="w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-[#141C16] text-[15px] focus:outline-none focus:border-[#70B83A] focus:ring-2 focus:ring-[#70B83A]/15 transition"
                  />
                </div>

                {/* Read Time */}
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-2">
                    Read Time
                  </label>
                  <input
                    type="text"
                    value={form.readTime}
                    onChange={(e) => set('readTime', e.target.value)}
                    placeholder="3 min read"
                    className="w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-[#141C16] text-[15px] focus:outline-none focus:border-[#70B83A] focus:ring-2 focus:ring-[#70B83A]/15 transition"
                  />
                </div>

                {/* Publishing Schedule */}
                <div className="md:col-span-2 p-5 rounded-2xl bg-[#F8FAF8] border border-gray-200 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                        <Clock size={14} className="text-[#70B83A]" />
                        <span>Publishing Schedule</span>
                      </label>
                      <p className="text-xs text-gray-500 font-light mt-0.5">
                        Publish immediately, schedule for a future date &amp; time, or save as a draft
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      { id: 'published', label: 'Publish Now', desc: 'Visible immediately' },
                      { id: 'scheduled', label: 'Schedule Post', desc: 'Go live at set time' },
                      { id: 'draft', label: 'Save as Draft', desc: 'Hidden from public' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => set('status', opt.id)}
                        className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                          form.status === opt.id
                            ? 'bg-white border-[#70B83A] ring-2 ring-[#70B83A]/20'
                            : 'bg-white/60 border-gray-200 hover:bg-white'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#141C16]">{opt.label}</p>
                        <p className="text-[11px] text-gray-500">{opt.desc}</p>
                      </button>
                    ))}
                  </div>

                  {form.status === 'scheduled' && (
                    <div className="pt-2">
                      <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                        Scheduled Date &amp; Time <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={form.scheduledAtLocal}
                        onChange={(e) => set('scheduledAtLocal', e.target.value)}
                        className="w-full sm:w-80 px-4 py-2.5 rounded-xl bg-white border border-gray-300 text-[#141C16] text-sm focus:outline-none focus:border-[#70B83A] focus:ring-2 focus:ring-[#70B83A]/15 transition"
                      />
                      <p className="text-[11px] text-gray-500 mt-1.5">
                        This post will stay hidden from the website and automatically go live at the selected date and time.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Featured Banner Image Selection & Upload */}
            <div className="bg-white border border-gray-200/90 rounded-2xl p-6 md:p-8 shadow-xs space-y-6">
              <div className="border-b border-gray-100 pb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#141C16] uppercase tracking-wider">
                    2. Hero &amp; Cover Image
                  </h2>
                  <p className="text-xs text-gray-400 font-light mt-0.5">
                    Top hero banner image for article header and preview card
                  </p>
                </div>
                <span className="text-xs text-gray-500">Supports direct upload, URL, or site presets</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                {/* Left: Input + Presets + Upload */}
                <div className="md:col-span-7 space-y-4">
                  <div>
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-2">
                      Cover Image URL
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={form.coverImage}
                        onChange={(e) => set('coverImage', e.target.value)}
                        placeholder="e.g. /images/news-hero.jpg or https://..."
                        className="flex-1 px-4 py-3 rounded-xl bg-white border border-gray-300 text-[#141C16] text-sm focus:outline-none focus:border-[#70B83A] focus:ring-2 focus:ring-[#70B83A]/15 transition font-mono"
                      />
                      <label className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-bold cursor-pointer transition">
                        <Upload size={14} />
                        <span>{uploadingCover ? 'Uploading…' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleCoverUpload}
                          disabled={uploadingCover}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Quick Presets */}
                  <div>
                    <p className="text-xs font-bold text-gray-600 mb-2">Quick Company Photo Presets:</p>
                    <div className="grid grid-cols-2 gap-2">
                      {PRESET_IMAGES.map((preset) => (
                        <button
                          key={preset.url}
                          type="button"
                          onClick={() => set('coverImage', preset.url)}
                          className={`text-left p-2.5 rounded-xl border text-xs transition cursor-pointer flex items-center gap-2 ${
                            form.coverImage === preset.url
                              ? 'bg-[#F0FDF4] border-[#70B83A] text-[#2E7D32] font-bold'
                              : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                          }`}
                        >
                          <span className="w-2 h-2 rounded-full bg-[#70B83A]" />
                          <span className="truncate">{preset.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right: Live Image Preview Box */}
                <div className="md:col-span-5">
                  <p className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                    Cover Preview
                  </p>
                  <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden bg-gray-100 border border-gray-200 shadow-inner">
                    {form.coverImage ? (
                      <img
                        src={form.coverImage}
                        alt="Cover Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                        No cover image selected
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Executive Summary */}
            <div className="bg-white border border-gray-200/90 rounded-2xl p-6 md:p-8 shadow-xs space-y-3">
              <div className="border-b border-gray-100 pb-3">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">
                  3. Lead Summary <span className="text-red-500">*</span>
                </label>
                <p className="text-xs text-gray-400 font-light mt-0.5">
                  The bold 2-3 sentence introductory summary displayed under the headline
                </p>
              </div>
              <textarea
                value={form.summary}
                onChange={(e) => set('summary', e.target.value)}
                placeholder="Enter the primary executive summary of the announcement…"
                required
                rows={3}
                className="w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-[#141C16] placeholder-gray-400 text-[15px] leading-relaxed focus:outline-none focus:border-[#70B83A] focus:ring-2 focus:ring-[#70B83A]/15 transition resize-none font-medium"
              />

              {/* Live Newsfeed Teaser Card Preview */}
              <div className="pt-3 border-t border-gray-100">
                <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10CFC9]" />
                  Live Newsfeed Card Preview
                </p>
                <div className="p-4 rounded-xl bg-[#F8FAF8] border border-gray-200 flex flex-col sm:flex-row gap-4 items-start">
                  <div className="w-full sm:w-44 aspect-[16/10] rounded-lg overflow-hidden bg-gray-200 shrink-0">
                    <img
                      src={form.coverImage || '/images/news-hero.jpg'}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EBF7F7] text-[#007580] border border-[#BBE3E4]">
                        {form.category}
                      </span>
                      <span className="text-xs text-gray-400">{form.date}</span>
                    </div>
                    <h4 className="text-[15px] font-bold text-[#141C16] leading-snug">
                      {form.title || 'Headline will appear here…'}
                    </h4>
                    <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                      {form.summary || 'Summary description will appear here…'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Rich Formatted Article Content & Editor with Real-Time Live Preview */}
            <div className="bg-white border border-gray-200/90 rounded-2xl p-6 md:p-8 shadow-xs space-y-4">
              <div className="border-b border-gray-100 pb-3 flex items-center justify-between flex-wrap gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-[#141C16] uppercase tracking-wider">
                      4. Rich Article Content (Full Story)
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F0FDF4] text-[#2E7D32] border border-[#DCFCE7] text-[11px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#70B83A] animate-pulse" />
                      Live Preview Active
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 font-light mt-0.5">
                    Format headings, bold, italic, brand colors, blockquotes, and embedded photos
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* Mode switch: Split / Code / Live Preview */}
                  <div className="inline-flex rounded-xl bg-gray-100 p-1 border border-gray-200">
                    <button
                      type="button"
                      onClick={() => setContentViewMode('split')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        contentViewMode === 'split'
                          ? 'bg-white text-[#141C16] shadow-xs'
                          : 'text-gray-500 hover:text-[#141C16]'
                      }`}
                      title="Side-by-side Editor & Live Preview"
                    >
                      <Columns size={12} />
                      <span>Split View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentViewMode('write')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        contentViewMode === 'write'
                          ? 'bg-white text-[#141C16] shadow-xs'
                          : 'text-gray-500 hover:text-[#141C16]'
                      }`}
                      title="Code Editor Only"
                    >
                      <Edit3 size={12} />
                      <span>Write</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentViewMode('preview')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        contentViewMode === 'preview'
                          ? 'bg-white text-[#70B83A] shadow-xs'
                          : 'text-gray-500 hover:text-[#141C16]'
                      }`}
                      title="Rendered Output Only"
                    >
                      <Eye size={12} />
                      <span>Preview</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('preview')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#70B83A] bg-[#F0FDF4] text-[#2E7D32] text-xs font-bold hover:bg-[#DCFCE7] transition cursor-pointer shadow-xs"
                    title="View Full Public Article Page Preview"
                  >
                    <Maximize2 size={13} />
                    <span className="hidden sm:inline">Full Page Preview</span>
                  </button>
                </div>
              </div>

              {/* Rich Formatting Toolbar */}
              <div className="flex flex-wrap items-center gap-1.5 p-2 bg-[#F8FAF8] rounded-xl border border-gray-200">
                {/* Bold */}
                <button
                  type="button"
                  onClick={() => insertFormatting('<strong>', '</strong>', 'bold text')}
                  className="p-2 rounded-lg hover:bg-white hover:shadow-xs text-gray-700 transition"
                  title="Bold (**text** or <strong>)"
                >
                  <Bold size={15} />
                </button>

                {/* Italic */}
                <button
                  type="button"
                  onClick={() => insertFormatting('<em>', '</em>', 'italic text')}
                  className="p-2 rounded-lg hover:bg-white hover:shadow-xs text-gray-700 transition"
                  title="Italic (*text* or <em>)"
                >
                  <Italic size={15} />
                </button>

                {/* Underline */}
                <button
                  type="button"
                  onClick={() => insertFormatting('<u>', '</u>', 'underlined text')}
                  className="p-2 rounded-lg hover:bg-white hover:shadow-xs text-gray-700 transition"
                  title="Underline"
                >
                  <Underline size={15} />
                </button>

                <div className="h-5 w-px bg-gray-300 mx-1" />

                {/* Heading 2 */}
                <button
                  type="button"
                  onClick={() => insertFormatting('<h2 class="text-2xl font-bold text-[#141C16] mt-8 mb-4">', '</h2>', 'Section Heading')}
                  className="px-2.5 py-1.5 rounded-lg hover:bg-white hover:shadow-xs text-gray-700 text-xs font-bold transition flex items-center gap-1"
                  title="Section Heading (H2)"
                >
                  <Heading2 size={15} /> H2
                </button>

                {/* Heading 3 */}
                <button
                  type="button"
                  onClick={() => insertFormatting('<h3 class="text-xl font-bold text-[#007580] mt-6 mb-3">', '</h3>', 'Sub-heading')}
                  className="px-2.5 py-1.5 rounded-lg hover:bg-white hover:shadow-xs text-gray-700 text-xs font-bold transition flex items-center gap-1"
                  title="Sub-heading (H3)"
                >
                  <Heading3 size={15} /> H3
                </button>

                <div className="h-5 w-px bg-gray-300 mx-1" />

                {/* Color dropdown button */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowColorPicker(!showColorPicker)}
                    className="px-2.5 py-1.5 rounded-lg hover:bg-white hover:shadow-xs text-gray-700 text-xs font-bold transition flex items-center gap-1.5 border border-transparent hover:border-gray-200 cursor-pointer"
                    title="Text color"
                  >
                    <Palette size={15} className="text-[#70B83A]" />
                    <span>Color</span>
                  </button>

                  {showColorPicker && (
                    <div className="absolute left-0 top-full mt-2 w-48 bg-white border border-gray-200 rounded-xl shadow-xl p-2 z-40 space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2 py-1">
                        Brand Palette
                      </p>
                      {COLOR_OPTIONS.map((col) => (
                        <button
                          key={col.hex}
                          type="button"
                          onClick={() => insertColor(col.hex)}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-gray-50 flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer"
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span>{col.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="h-5 w-px bg-gray-300 mx-1" />

                {/* Quote */}
                <button
                  type="button"
                  onClick={() => insertFormatting('<blockquote class="border-l-4 border-[#70B83A] pl-4 py-1.5 my-6 italic text-gray-700 font-light bg-[#F0FDF4]/50 rounded-r-xl">', '</blockquote>', 'Impact Energies executive quotation')}
                  className="p-2 rounded-lg hover:bg-white hover:shadow-xs text-gray-700 transition"
                  title="Blockquote"
                >
                  <Quote size={15} />
                </button>

                {/* Bullet list */}
                <button
                  type="button"
                  onClick={() => insertFormatting('<ul class="list-disc pl-6 space-y-2 my-4 text-gray-700">\n  <li>', '</li>\n  <li>Second key point</li>\n</ul>', 'First bullet point')}
                  className="p-2 rounded-lg hover:bg-white hover:shadow-xs text-gray-700 transition"
                  title="Bulleted List"
                >
                  <List size={15} />
                </button>

                {/* Numbered list */}
                <button
                  type="button"
                  onClick={() => insertFormatting('<ol class="list-decimal pl-6 space-y-2 my-4 text-gray-700">\n  <li>', '</li>\n  <li>Numbered point two</li>\n</ol>', 'First numbered step')}
                  className="p-2 rounded-lg hover:bg-white hover:shadow-xs text-gray-700 transition"
                  title="Numbered List"
                >
                  <ListOrdered size={15} />
                </button>

                <div className="h-5 w-px bg-gray-300 mx-1" />

                {/* Insert Image */}
                <button
                  type="button"
                  onClick={insertImageTag}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-gray-700 text-xs font-bold hover:border-[#70B83A] hover:text-[#70B83A] transition shadow-xs cursor-pointer"
                  title="Embed Image in Content"
                >
                  <ImageIcon size={14} className="text-[#007580]" />
                  <span>Add Image</span>
                </button>

                {/* Link */}
                <button
                  type="button"
                  onClick={insertLink}
                  className="p-2 rounded-lg hover:bg-white hover:shadow-xs text-gray-700 transition"
                  title="Add Hyperlink"
                >
                  <Link2 size={15} />
                </button>
              </div>

              {/* Editor & Live Preview Grid */}
              <div
                className={`gap-5 ${
                  contentViewMode === 'split'
                    ? 'grid grid-cols-1 lg:grid-cols-2'
                    : 'grid grid-cols-1'
                }`}
              >
                {/* Editor Column (visible in 'split' or 'write') */}
                {(contentViewMode === 'split' || contentViewMode === 'write') && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-gray-500 px-1">
                      <span className="font-semibold text-gray-700">Content Input (Markdown or HTML)</span>
                      <span className="font-mono text-[11px] text-gray-400">
                        {form.contentHtml.length} chars
                      </span>
                    </div>
                    <textarea
                      ref={editorTextareaRef}
                      value={form.contentHtml}
                      onChange={(e) => set('contentHtml', e.target.value)}
                      placeholder={`Impact Energies ("Impact" or the "Company") today announced...\n\n<h2 class="text-2xl font-bold text-[#141C16] mt-8 mb-4">Strategic Exploration Rationale</h2>\n\nThrough advanced 3D seismic interpretation and partner alignment...`}
                      rows={contentViewMode === 'split' ? 18 : 14}
                      className="w-full px-5 py-4 rounded-xl bg-white border border-gray-300 text-[#141C16] placeholder-gray-400 text-[14px] font-mono leading-relaxed focus:outline-none focus:border-[#70B83A] focus:ring-2 focus:ring-[#70B83A]/15 transition resize-y"
                    />
                    <p className="text-xs text-gray-400 font-light">
                      Supports markdown shortcuts like **bold** and *italic* as well as custom HTML tags. Live preview updates instantly.
                    </p>
                  </div>
                )}

                {/* Live Real-Time Rendered Output (visible in 'split' or 'preview') */}
                {(contentViewMode === 'split' || contentViewMode === 'preview') && (
                  <div className="flex flex-col rounded-xl border border-[#70B83A]/50 bg-[#FCFDFC] overflow-hidden shadow-xs">
                    <div className="bg-[#F0FDF4] px-4 py-2.5 border-b border-[#DCFCE7] flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 text-[#2E7D32] font-bold">
                        <span className="w-2 h-2 rounded-full bg-[#70B83A] animate-pulse" />
                        <span>Live Formatted Preview</span>
                      </div>
                      <span className="text-[11px] text-gray-500 font-light">
                        Real-time styling &amp; output
                      </span>
                    </div>

                    <div className="p-6 flex-1 overflow-y-auto max-h-[520px] bg-white">
                      {form.contentHtml.trim() ? (
                        <div
                          className="prose prose-sm md:prose-base max-w-none text-gray-800 leading-relaxed font-light
                            prose-headings:font-bold prose-headings:text-[#141C16] prose-headings:tracking-tight
                            prose-h2:text-xl md:prose-h2:2xl prose-h2:mt-6 prose-h2:mb-3
                            prose-h3:text-lg md:prose-h3:xl prose-h3:mt-5 prose-h3:mb-2
                            prose-p:my-3
                            prose-strong:font-bold prose-strong:text-[#141C16]
                            prose-em:italic
                            prose-blockquote:border-l-4 prose-blockquote:border-[#70B83A] prose-blockquote:pl-4 prose-blockquote:py-1.5 prose-blockquote:my-4 prose-blockquote:italic prose-blockquote:bg-[#F0FDF4]/50 prose-blockquote:rounded-r-xl
                            prose-ul:list-disc prose-ul:pl-6 prose-ul:space-y-1.5 prose-ul:my-4
                            prose-ol:list-decimal prose-ol:pl-6 prose-ol:space-y-1.5 prose-ol:my-4
                            prose-li:text-gray-700
                            prose-a:text-[#007580] prose-a:underline hover:prose-a:text-[#70B83A]
                            prose-img:rounded-xl prose-img:shadow-sm prose-img:my-4"
                          dangerouslySetInnerHTML={{
                            __html: renderRichContent(form.contentHtml),
                          }}
                        />
                      ) : (
                        <div className="py-16 text-center text-gray-400 italic text-sm">
                          <Eye size={24} className="mx-auto mb-2 text-gray-300" />
                          <p>Start typing or formatting on the left to see your live preview here.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 5. Additional Article Gallery Images */}
            <div className="bg-white border border-gray-200/90 rounded-2xl p-6 md:p-8 shadow-xs space-y-5">
              <div className="border-b border-gray-100 pb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#141C16] uppercase tracking-wider">
                    5. Additional Article Images &amp; Captions
                  </h2>
                  <p className="text-xs text-gray-400 font-light mt-0.5">
                    Visual gallery and supporting technical photographs displayed in the article
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addGalleryImage}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#2E7D32] text-xs font-bold transition cursor-pointer"
                >
                  <Plus size={13} /> Add Gallery Image
                </button>
              </div>

              {form.images.length === 0 ? (
                <p className="text-gray-400 text-sm font-light italic py-2">
                  No additional gallery images added yet. Click &quot;Add Gallery Image&quot; above to attach supporting images with captions.
                </p>
              ) : (
                <div className="space-y-4">
                  {form.images.map((img, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-gray-200 bg-[#F8FAF8] grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
                    >
                      <div className="md:col-span-5">
                        <label className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
                          Image URL
                        </label>
                        <input
                          type="text"
                          value={img.url}
                          onChange={(e) => updateGalleryImage(idx, 'url', e.target.value)}
                          placeholder="e.g. /images/refinery-pipes.jpg"
                          className="w-full px-3 py-2 rounded-lg bg-white border border-gray-300 text-sm font-mono focus:outline-none focus:border-[#70B83A]"
                        />
                      </div>

                      <div className="md:col-span-5">
                        <label className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
                          Photo Caption
                        </label>
                        <input
                          type="text"
                          value={img.caption}
                          onChange={(e) => updateGalleryImage(idx, 'caption', e.target.value)}
                          placeholder="e.g. Deepwater exploration acreage offshore South Africa"
                          className="w-full px-3 py-2 rounded-lg bg-white border border-gray-300 text-sm focus:outline-none focus:border-[#70B83A]"
                        />
                      </div>

                      <div className="md:col-span-2 flex items-center justify-end gap-2 pt-4 md:pt-0">
                        {img.url && (
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-200 border border-gray-300 shrink-0">
                            <img src={img.url} alt="" className="w-full h-full object-cover" />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => removeGalleryImage(idx)}
                          className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-red-50 text-gray-400 hover:text-red-600 transition cursor-pointer"
                          title="Delete photo"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 6. Attach PDF Document (Optional) */}
            <div className="bg-white border border-gray-200/90 rounded-2xl p-6 md:p-8 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-[#141C16] uppercase tracking-wider">
                    6. Attach PDF Document (Optional)
                  </h2>
                  <p className="text-xs text-gray-400 font-light mt-0.5">
                    Upload a PDF (max 3MB) or paste a PDF link — displayed below the article text with a Download button
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#2E7D32] text-xs font-bold transition cursor-pointer">
                  <Upload size={14} />
                  <span>{uploadingPdf ? 'Uploading PDF…' : 'Upload PDF'}</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={handlePdfUpload}
                    disabled={uploadingPdf}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                    Document Title / Label
                  </label>
                  <input
                    type="text"
                    value={form.pdfAttachment.title}
                    onChange={(e) =>
                      set('pdfAttachment', { ...form.pdfAttachment, title: e.target.value })
                    }
                    placeholder="e.g. Official Press Release Statement (PDF)"
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-gray-300 text-[#141C16] placeholder-gray-400 text-sm focus:outline-none focus:border-[#70B83A] focus:ring-2 focus:ring-[#70B83A]/15 transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1.5">
                    PDF File / URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={
                        form.pdfAttachment.url.startsWith('data:application/pdf')
                          ? `Uploaded: ${form.pdfAttachment.name || 'document.pdf'}`
                          : form.pdfAttachment.url
                      }
                      onChange={(e) => {
                        if (!form.pdfAttachment.url.startsWith('data:application/pdf')) {
                          set('pdfAttachment', {
                            ...form.pdfAttachment,
                            url: e.target.value,
                            name: e.target.value.split('/').pop() || 'document.pdf',
                          });
                        }
                      }}
                      readOnly={form.pdfAttachment.url.startsWith('data:application/pdf')}
                      placeholder="Upload a PDF above or paste https://...pdf"
                      className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-gray-300 text-[#141C16] placeholder-gray-400 text-sm font-mono focus:outline-none focus:border-[#70B83A] focus:ring-2 focus:ring-[#70B83A]/15 transition"
                    />
                    {form.pdfAttachment.url && (
                      <button
                        type="button"
                        onClick={() => set('pdfAttachment', { url: '', name: '', title: '' })}
                        className="p-2.5 rounded-xl border border-gray-200 bg-gray-50 hover:bg-red-50 text-gray-500 hover:text-red-600 transition cursor-pointer"
                        title="Remove PDF"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {form.pdfAttachment.url && (
                <div className="p-4 rounded-xl bg-[#FAFBF9] border border-gray-200 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-white border border-gray-200 flex items-center justify-center text-[#007580] shrink-0">
                      <FileText size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#141C16] truncate">
                        {form.pdfAttachment.title || form.pdfAttachment.name || 'Attached PDF'}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {form.pdfAttachment.name || 'PDF Document Ready'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#2E7D32] bg-[#F0FDF4] border border-[#DCFCE7] px-3 py-1 rounded-full shrink-0">
                    Attached
                  </span>
                </div>
              )}
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-end gap-3 pt-2 pb-8">
              <Link
                href="/admin/news"
                className="px-5 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-sm font-medium text-gray-700 transition"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#70B83A] hover:bg-[#5E942D] text-white font-semibold text-sm rounded-xl transition-colors disabled:opacity-60 shadow-sm cursor-pointer"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                <span>
                  {saving
                    ? 'Saving…'
                    : form.status === 'scheduled'
                      ? 'Schedule Article'
                      : form.status === 'draft'
                        ? 'Save as Draft'
                        : 'Save & Publish Article'}
                </span>
              </button>
            </div>
          </form>
        </main>
      )}

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200/90 py-4 px-6 md:px-10 text-center text-xs text-gray-400 mt-auto">
        Impact Energies CMS &bull; News &amp; Media Administration Panel
      </footer>
    </div>
  );
}
