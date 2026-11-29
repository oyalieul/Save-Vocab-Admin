import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  RefreshCw,
  Search,
  AlertCircle,
  Lock,
  BookOpen,
  X,
  ArrowLeft,
  Volume2,
} from 'lucide-react';
import {
  FirebaseConnectionConfig,
  GlobalCacheEntry,
  GlobalCacheWordFamilyItem,
} from '../types';
import { fetchGlobalCacheEntries } from '../services/firebaseService';

interface GlobalCachePageProps {
  config: FirebaseConnectionConfig | null;
}

const WORD_FAMILY_ORDER: Array<{ key: string; label: string }> = [
  { key: 'noun', label: 'Noun' },
  { key: 'verb', label: 'Verb' },
  { key: 'adjective', label: 'Adjective' },
  { key: 'adverb', label: 'Adverb' },
  { key: 'conjunction', label: 'Conjunction' },
  { key: 'interjection', label: 'Interjection' },
  { key: 'preposition', label: 'Preposition' },
  { key: 'pronoun', label: 'Pronoun' },
];

function formatListValue(val: string | string[] | undefined): string {
  if (!val) return '';
  if (Array.isArray(val)) return val.filter(Boolean).join(', ');
  return String(val);
}

function getTranslationPreview(entry: GlobalCacheEntry): string {
  if (!entry.translations || entry.translations.length === 0) return '';
  return entry.translations
    .filter((t) => t.translation)
    .map((t) => (t.language ? `${t.language}: ${t.translation}` : String(t.translation)))
    .join(' · ');
}

export const GlobalCachePage: React.FC<GlobalCachePageProps> = ({ config }) => {
  const [entries, setEntries] = useState<GlobalCacheEntry[]>([]);
  const [wordCount, setWordCount] = useState<number>(0);
  const [phraseCount, setPhraseCount] = useState<number>(0);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isPermissionError, setIsPermissionError] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [folderFilter, setFolderFilter] = useState<'all' | 'word' | 'phrase'>('all');
  const [posFilter, setPosFilter] = useState<string>('all');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState<boolean>(false);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const isSpeechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakText = useCallback(
    (text: string | undefined, key: string) => {
      const clean = (text || '').trim();
      if (!clean || !isSpeechSupported) return;

      const synth = window.speechSynthesis;
      if (speakingKey === key) {
        synth.cancel();
        setSpeakingKey(null);
        return;
      }

      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = 'en-US';
      utterance.rate = 0.92;

      const voices = synth.getVoices();
      const preferredVoice =
        voices.find((v) => v.lang === 'en-US' && v.localService) ||
        voices.find((v) => v.lang.startsWith('en-US')) ||
        voices.find((v) => v.lang.startsWith('en'));
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      utterance.onstart = () => setSpeakingKey(key);
      utterance.onend = () => setSpeakingKey((prev) => (prev === key ? null : prev));
      utterance.onerror = () => setSpeakingKey((prev) => (prev === key ? null : prev));

      setSpeakingKey(key);
      synth.speak(utterance);
    },
    [isSpeechSupported, speakingKey]
  );

  const loadCache = useCallback(async () => {
    if (!config) {
      setError('Firebase configuration is unavailable.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsPermissionError(false);

    try {
      const result = await fetchGlobalCacheEntries(config);
      setEntries(result.entries);
      setWordCount(result.wordCount);
      setPhraseCount(result.phraseCount);

      if (result.entries.length > 0) {
        setSelectedId((prev) =>
          prev && result.entries.some((e) => e.docPath === prev)
            ? prev
            : result.entries[0].docPath
        );
      } else {
        setSelectedId(null);
      }
    } catch (err: any) {
      const msg = err?.message || 'Failed to load Global Cache from Firestore.';
      const code = err?.code || '';
      const permDenied =
        code === 'permission-denied' ||
        msg.toLowerCase().includes('permission') ||
        msg.toLowerCase().includes('insufficient');

      setIsPermissionError(permDenied);
      setError(msg);
      setEntries([]);
    } finally {
      setIsLoading(false);
    }
  }, [config]);

  useEffect(() => {
    loadCache();
  }, [loadCache]);

  const availablePartsOfSpeech = useMemo(() => {
    const set = new Set<string>();
    for (const item of entries) {
      if (item.partOfSpeech && item.partOfSpeech.trim()) {
        set.add(item.partOfSpeech.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      if (folderFilter !== 'all' && item.folder !== folderFilter) {
        return false;
      }
      if (posFilter !== 'all' && (item.partOfSpeech || '').trim() !== posFilter) {
        return false;
      }
      if (!q) return true;

      const haystack = [
        item.word,
        item.pronunciation,
        item.category,
        item.partOfSpeech,
        item.definition,
        formatListValue(item.synonym),
        formatListValue(item.antonym),
        getTranslationPreview(item),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [entries, folderFilter, posFilter, searchQuery]);

  const selectedEntry = useMemo(() => {
    if (filteredEntries.length === 0) return null;
    return (
      filteredEntries.find((e) => e.docPath === selectedId) ||
      filteredEntries[0]
    );
  }, [filteredEntries, selectedId]);

  const handleSelectEntry = (docPath: string) => {
    if (isSpeechSupported) {
      window.speechSynthesis.cancel();
      setSpeakingKey(null);
    }
    setSelectedId(docPath);
    setMobileShowDetail(true);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setFolderFilter('all');
    setPosFilter('all');
  };

  const wordFamilyGroups = useMemo(() => {
    if (!selectedEntry?.wordFamily) return [];
    const groups: Array<{ label: string; items: GlobalCacheWordFamilyItem[] }> = [];
    const seenKeys = new Set<string>(['root']);

    for (const { key, label } of WORD_FAMILY_ORDER) {
      seenKeys.add(key);
      const raw = selectedEntry.wordFamily[key];
      if (Array.isArray(raw) && raw.length > 0) {
        groups.push({ label, items: raw as GlobalCacheWordFamilyItem[] });
      }
    }

    for (const [key, raw] of Object.entries(selectedEntry.wordFamily)) {
      if (seenKeys.has(key)) continue;
      if (Array.isArray(raw) && raw.length > 0) {
        groups.push({
          label: key.charAt(0).toUpperCase() + key.slice(1),
          items: raw as GlobalCacheWordFamilyItem[],
        });
      }
    }

    return groups;
  }, [selectedEntry]);

  const verbFormEntries = useMemo(() => {
    if (!selectedEntry?.verbForms) return [];
    const orderedLabels: Record<string, string> = {
      present: 'Present',
      past: 'Past',
      pastParticiple: 'Past Participle',
    };
    return Object.entries(selectedEntry.verbForms)
      .filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== '')
      .map(([key, val]) => ({
        key,
        label: orderedLabels[key] || key,
        value: String(val),
      }));
  }, [selectedEntry]);

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Global Cache</h2>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            <span>{entries.length} entries</span>
            <span aria-hidden="true">·</span>
            <span>{wordCount} words</span>
            <span aria-hidden="true">·</span>
            <span>{phraseCount} phrases</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Folder Filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'word', 'phrase'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFolderFilter(tab)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  folderFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'all'
                  ? `All (${entries.length})`
                  : tab === 'word'
                  ? `Word (${wordCount})`
                  : `Phrase (${phraseCount})`}
              </button>
            ))}
          </div>

          {/* Part of Speech Filter */}
          {availablePartsOfSpeech.length > 0 && (
            <select
              value={posFilter}
              onChange={(e) => setPosFilter(e.target.value)}
              aria-label="Filter by part of speech"
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Parts of Speech</option>
              {availablePartsOfSpeech.map((pos) => (
                <option key={pos} value={pos}>
                  {pos}
                </option>
              ))}
            </select>
          )}

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search word, translation, meaning..."
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={loadCache}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-indigo-600' : 'text-slate-500'}`} />
            <span>Reload</span>
          </button>
        </div>
      </div>

      {/* Permission Error Helper */}
      {isPermissionError && (
        <div className="bg-white border border-amber-300 rounded-xl p-5 space-y-3">
          <div className="flex items-start gap-2.5 text-amber-900">
            <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-bold text-sm">Firestore Rules Block Reading Global Cache</p>
              <p className="text-slate-600">
                Add read rules for <code className="font-mono bg-slate-100 px-1 rounded">globalCache</code> and collection groups <code className="font-mono bg-slate-100 px-1 rounded">word</code> and <code className="font-mono bg-slate-100 px-1 rounded">phrase</code> in your Firebase Console:
              </p>
            </div>
          </div>
          <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto">
{`match /globalCache/{document=**} {
  allow read: if isAdmin() || request.auth != null;
  allow write: if request.auth != null;
}

match /{path=**}/word/{wordId} {
  allow read: if isAdmin();
}

match /{path=**}/phrase/{phraseId} {
  allow read: if isAdmin();
}`}
          </pre>
          <button
            type="button"
            onClick={loadCache}
            className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors"
          >
            Retry Loading Global Cache
          </button>
        </div>
      )}

      {/* General Error */}
      {error && !isPermissionError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Split Master-Detail Panel (matching wireframe) */}
      {!isPermissionError && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 lg:divide-x lg:divide-slate-200 min-h-[600px]">
          {/* Left Master List */}
          <aside
            className={`lg:col-span-4 flex flex-col bg-white ${
              mobileShowDetail ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                Entries ({filteredEntries.length})
              </span>
              {(folderFilter !== 'all' || posFilter !== 'all' || searchQuery) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-indigo-600 hover:underline font-medium"
                >
                  Reset filters
                </button>
              )}
            </div>

            {isLoading ? (
              <div className="divide-y divide-slate-200">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="p-4 space-y-2 animate-pulse">
                    <div className="h-4 w-32 bg-slate-200 rounded" />
                    <div className="h-3 w-20 bg-slate-100 rounded" />
                    <div className="h-3 w-48 bg-slate-100 rounded" />
                    <div className="flex gap-1.5 pt-1">
                      <div className="h-4 w-12 bg-slate-100 rounded" />
                      <div className="h-4 w-12 bg-slate-100 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
                <BookOpen className="w-7 h-7 text-slate-300" />
                <p className="text-sm font-semibold text-slate-800">
                  {entries.length === 0 ? 'No Global Cache entries found' : 'No matching entries'}
                </p>
                <p className="text-xs text-slate-500 max-w-xs">
                  {entries.length === 0
                    ? 'No documents were returned from /globalCache (word and phrase subcollections).'
                    : 'Try adjusting your search query or filters.'}
                </p>
                {entries.length > 0 && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-1 px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 overflow-y-auto max-h-[calc(100vh-250px)]">
                {filteredEntries.map((item) => {
                  const isSelected = selectedEntry?.docPath === item.docPath;
                  const translationText = getTranslationPreview(item);

                  return (
                    <button
                      key={item.docPath}
                      type="button"
                      onClick={() => handleSelectEntry(item.docPath)}
                      className={`w-full text-left px-4 py-3.5 transition-colors block focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                        isSelected
                          ? 'bg-slate-900 text-white'
                          : 'bg-white hover:bg-slate-50 text-slate-900'
                      }`}
                    >
                      {/* Line 1: Word / Phrase */}
                      <div className="text-sm font-bold truncate">
                        {item.word}
                      </div>

                      {/* Line 2: Pronunciation */}
                      <div
                        className={`text-xs font-mono mt-0.5 truncate ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {item.pronunciation || '—'}
                      </div>

                      {/* Line 3: Translation */}
                      <div
                        className={`text-xs mt-1 truncate ${
                          isSelected ? 'text-slate-200' : 'text-slate-600'
                        }`}
                      >
                        {translationText || 'No translation'}
                      </div>

                      {/* Line 4: Category Chip + Part of Speech Chip */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap ${
                            isSelected
                              ? 'bg-slate-800 text-slate-100 border border-slate-700'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {item.category}
                        </span>
                        {item.partOfSpeech && (
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap ${
                              isSelected
                                ? 'bg-indigo-600/30 text-indigo-100 border border-indigo-400/40'
                                : 'bg-indigo-50 text-indigo-700 border border-indigo-200/80'
                            }`}
                          >
                            {item.partOfSpeech}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Right Detail Pane */}
          <section
            className={`lg:col-span-8 bg-white overflow-y-auto max-h-[calc(100vh-200px)] ${
              mobileShowDetail ? 'block' : 'hidden lg:block'
            }`}
          >
            {isLoading ? (
              <div className="p-8 space-y-6 animate-pulse">
                <div className="space-y-3 pb-6 border-b border-slate-200">
                  <div className="h-3 w-36 bg-slate-200 rounded" />
                  <div className="h-8 w-56 bg-slate-200 rounded" />
                  <div className="h-4 w-full max-w-lg bg-slate-100 rounded" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="h-20 bg-slate-100 rounded-lg" />
                  <div className="h-20 bg-slate-100 rounded-lg" />
                </div>
              </div>
            ) : !selectedEntry ? (
              <div className="h-full min-h-[420px] flex flex-col items-center justify-center p-8 text-center text-slate-500">
                <BookOpen className="w-8 h-8 text-slate-300 mb-2" />
                <p className="text-sm font-semibold text-slate-700">
                  Select a word or phrase to inspect its details
                </p>
              </div>
            ) : (
              <div className="p-6 sm:p-8 space-y-8">
                {/* Mobile Back Button */}
                <button
                  type="button"
                  onClick={() => setMobileShowDetail(false)}
                  className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to list</span>
                </button>

                {/* 1. Header & Core Meaning */}
                <div className="pb-6 border-b border-slate-200 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-700">{selectedEntry.category}</span>
                      {selectedEntry.partOfSpeech && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-indigo-700">{selectedEntry.partOfSpeech}</span>
                        </>
                      )}
                      {selectedEntry.registers && selectedEntry.registers.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{selectedEntry.registers.join(' · ')}</span>
                        </>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 break-all">
                      {selectedEntry.docPath}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-3xl font-bold text-slate-900 tracking-tight">
                      {selectedEntry.word}
                    </h3>

                    {isSpeechSupported && (
                      <button
                        type="button"
                        onClick={() => speakText(selectedEntry.word, 'main-word')}
                        title={`Pronounce "${selectedEntry.word}"`}
                        aria-label={`Pronounce ${selectedEntry.word}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                          speakingKey === 'main-word'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 hover:text-indigo-700 hover:border-indigo-300'
                        }`}
                      >
                        <Volume2 className="w-4 h-4 shrink-0" />
                        <span>{speakingKey === 'main-word' ? 'Speaking...' : 'Listen'}</span>
                      </button>
                    )}

                    {selectedEntry.pronunciation && (
                      <span className="font-mono text-sm text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded">
                        {selectedEntry.pronunciation}
                      </span>
                    )}
                  </div>

                  {selectedEntry.definition && (
                    <p className="text-base text-slate-800 leading-relaxed">
                      {selectedEntry.definition}
                    </p>
                  )}

                  {selectedEntry.example && (
                    <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3 flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                          Example
                        </span>
                        <p className="text-sm text-slate-700 italic leading-relaxed">
                          &ldquo;{selectedEntry.example}&rdquo;
                        </p>
                      </div>
                      {isSpeechSupported && (
                        <button
                          type="button"
                          onClick={() => speakText(selectedEntry.example, 'main-example')}
                          title="Listen to example sentence"
                          aria-label="Listen to example sentence"
                          className={`p-1.5 rounded-md border transition-colors shrink-0 ${
                            speakingKey === 'main-example'
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-500 border-slate-200 hover:text-indigo-700 hover:border-indigo-300'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* 2. Translations */}
                {selectedEntry.translations && selectedEntry.translations.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-slate-900">
                      Translations
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {selectedEntry.translations.map((item, idx) => (
                        <div
                          key={`${item.language || 'lang'}-${idx}`}
                          className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/40"
                        >
                          <span className="text-xs font-medium text-slate-500 block">
                            {item.language || 'Translation'}
                          </span>
                          <span className="text-base font-semibold text-slate-900 mt-0.5 block">
                            {item.translation || '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Synonym, Antonym, Connotation & Usage Note */}
                {(selectedEntry.synonym ||
                  selectedEntry.antonym ||
                  selectedEntry.connotation ||
                  selectedEntry.usageNote) && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-slate-900">
                      Lexical Context &amp; Usage
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {selectedEntry.synonym && (
                        <div className="border border-slate-200 rounded-lg p-3.5">
                          <span className="text-xs font-medium text-slate-500 block">
                            Synonym
                          </span>
                          <span className="text-sm font-semibold text-emerald-700 mt-1 block">
                            {formatListValue(selectedEntry.synonym)}
                          </span>
                        </div>
                      )}
                      {selectedEntry.antonym && (
                        <div className="border border-slate-200 rounded-lg p-3.5">
                          <span className="text-xs font-medium text-slate-500 block">
                            Antonym
                          </span>
                          <span className="text-sm font-semibold text-rose-700 mt-1 block">
                            {formatListValue(selectedEntry.antonym)}
                          </span>
                        </div>
                      )}
                      {selectedEntry.connotation && (
                        <div className="border border-slate-200 rounded-lg p-3.5">
                          <span className="text-xs font-medium text-slate-500 block">
                            Connotation
                          </span>
                          <p className="text-sm text-slate-800 mt-1 leading-relaxed">
                            {selectedEntry.connotation}
                          </p>
                        </div>
                      )}
                      {selectedEntry.usageNote && (
                        <div className="border border-slate-200 rounded-lg p-3.5">
                          <span className="text-xs font-medium text-slate-500 block">
                            Usage Note
                          </span>
                          <p className="text-sm text-slate-800 mt-1 leading-relaxed">
                            {selectedEntry.usageNote}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 4. Verb Forms */}
                {verbFormEntries.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-slate-900">
                      Verb Forms
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {verbFormEntries.map((vf) => (
                        <div
                          key={vf.key}
                          className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/40"
                        >
                          <span className="text-xs font-medium text-slate-500 block">
                            {vf.label}
                          </span>
                          <span className="text-sm font-bold font-mono text-slate-900 mt-0.5 block">
                            {vf.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Collocations & Prepositions */}
                {((selectedEntry.collocations && selectedEntry.collocations.length > 0) ||
                  (selectedEntry.prepositions && selectedEntry.prepositions.length > 0)) && (
                  <div className="grid grid-cols-1 gap-6">
                    {selectedEntry.collocations && selectedEntry.collocations.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-sm font-bold text-slate-900">
                          Collocations
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {selectedEntry.collocations.map((col, idx) => (
                            <span
                              key={`${col}-${idx}`}
                              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800"
                            >
                              {col}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedEntry.prepositions && selectedEntry.prepositions.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-sm font-bold text-slate-900">
                          Prepositions &amp; Patterns
                        </h4>
                        <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                          {selectedEntry.prepositions.map((prep, idx) => (
                            <div key={idx} className="p-3.5 space-y-1">
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <span className="text-sm font-bold text-slate-900 font-mono">
                                  {prep.preposition || '—'}
                                </span>
                                {prep.meaning && (
                                  <span className="text-xs text-slate-500">
                                    {prep.meaning}
                                  </span>
                                )}
                              </div>
                              {prep.example && (
                                <p className="text-xs text-slate-600 italic">
                                  &ldquo;{prep.example}&rdquo;
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 6. Word Family & Root */}
                {(selectedEntry.wordFamily?.root?.word || wordFamilyGroups.length > 0) && (
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-slate-900">
                      Word Family &amp; Etymology
                    </h4>

                    {selectedEntry.wordFamily?.root &&
                      (selectedEntry.wordFamily.root.word ||
                        selectedEntry.wordFamily.root.definition) && (
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <span className="text-xs font-semibold text-slate-500">Root:</span>
                            <span className="text-sm font-bold font-mono text-slate-900">
                              {selectedEntry.wordFamily.root.word || '—'}
                            </span>
                          </div>
                          {selectedEntry.wordFamily.root.definition && (
                            <span className="text-xs text-slate-600">
                              {selectedEntry.wordFamily.root.definition}
                            </span>
                          )}
                        </div>
                      )}

                    {wordFamilyGroups.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {wordFamilyGroups.map((group) => (
                          <div
                            key={group.label}
                            className="border border-slate-200 rounded-lg p-4 space-y-3"
                          >
                            <span className="text-xs font-bold text-indigo-700 block">
                              {group.label}
                            </span>
                            <div className="divide-y divide-slate-100 space-y-2.5">
                              {group.items.map((fam, idx) => {
                                const famKey = `fam-${group.label}-${idx}`;
                                return (
                                  <div key={idx} className={idx > 0 ? 'pt-2.5' : ''}>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-sm font-bold text-slate-900">
                                        {fam.word || '—'}
                                      </span>
                                      {fam.word && isSpeechSupported && (
                                        <button
                                          type="button"
                                          onClick={() => speakText(fam.word, famKey)}
                                          title={`Pronounce "${fam.word}"`}
                                          aria-label={`Pronounce ${fam.word}`}
                                          className={`p-1 rounded transition-colors ${
                                            speakingKey === famKey
                                              ? 'bg-indigo-600 text-white'
                                              : 'text-slate-400 hover:text-indigo-700 hover:bg-indigo-50'
                                          }`}
                                        >
                                          <Volume2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                    {fam.definition && (
                                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                                        {fam.definition}
                                      </p>
                                    )}
                                    {fam.example && (
                                      <p className="text-xs text-slate-500 italic mt-1">
                                        &ldquo;{fam.example}&rdquo;
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 7. Additional Fields (for phrase-specific or extra metadata) */}
                {selectedEntry.extraFields && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-slate-900">
                      Additional Details
                    </h4>
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                      {Object.entries(selectedEntry.extraFields).map(([key, val]) => (
                        <div
                          key={key}
                          className="p-3 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 text-xs"
                        >
                          <span className="font-mono font-semibold text-slate-500 sm:w-44 shrink-0">
                            {key}
                          </span>
                          <span className="text-slate-800 break-words">
                            {typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean'
                              ? String(val)
                              : JSON.stringify(val)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
