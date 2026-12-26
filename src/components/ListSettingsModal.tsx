import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Users,
  Trash2,
  Check,
  Copy,
  UserCheck,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import {
  ShoppingList,
  FamilyContact,
  ListColorKey,
  LIST_COLORS,
  FAMILY_ROLE_PRESETS,
} from '../types';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';

interface ListSettingsModalProps {
  isOpen: boolean;
  editingList: ShoppingList | null;
  familyContacts: FamilyContact[];
  currentUserId?: string;
  onClose: () => void;
  onSave: (data: {
    title: string;
    color: ListColorKey;
    isSharedWithFamily: boolean;
    familyTags: string[];
    memberIds: string[];
  }) => Promise<void>;
  onDelete?: (listId: string) => Promise<void>;
}

export const ListSettingsModal: React.FC<ListSettingsModalProps> = ({
  isOpen,
  editingList,
  familyContacts,
  currentUserId,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [color, setColor] = useState<ListColorKey>('amber');
  const [isSharedWithFamily, setIsSharedWithFamily] = useState(true);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [familyTags, setFamilyTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useBodyScrollLock(isOpen);
  const sheetRef = useSwipeToDismiss({
    enabled: isOpen && !confirmDeleteOpen,
    onClose,
  });

  const isOwner =
    !editingList || !currentUserId || editingList.ownerId === currentUserId;

  useEffect(() => {
    if (!isOpen || !isOwner || editingList) return;
    const focusTitleInput = () => {
      const el = titleInputRef.current;
      if (!el || el.disabled) return;
      el.focus();
      const len = el.value.length;
      try {
        el.setSelectionRange(len, len);
      } catch {
        // Ignore selection errors on unsupported inputs
      }
    };
    const rafId = window.requestAnimationFrame(focusTitleInput);
    const t1 = window.setTimeout(focusTitleInput, 80);
    const t2 = window.setTimeout(focusTitleInput, 180);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [isOpen, isOwner, editingList?.id]);

  useEffect(() => {
    if (editingList) {
      setTitle(editingList.title);
      setColor(editingList.color);
      setIsSharedWithFamily(editingList.isSharedWithFamily);
      setSelectedMemberIds(
        (editingList.memberIds || []).filter(
          (id) => id && id !== editingList.ownerId
        )
      );
      setFamilyTags(editingList.familyTags || []);
    } else {
      setTitle('');
      setColor('amber');
      setIsSharedWithFamily(true);
      setSelectedMemberIds([]);
      setFamilyTags([]);
    }
    setCustomTag('');
    setCopiedCode(false);
    setConfirmDeleteOpen(false);
    setDeleting(false);
  }, [editingList, isOpen]);

  // Combine saved contacts + any existing members on editingList not yet in contacts
  const selectableContacts = useMemo(() => {
    const map = new Map<string, { uid: string; name: string }>();
    for (const c of familyContacts) {
      if (c.contactUid && c.contactUid !== currentUserId) {
        map.set(c.contactUid, { uid: c.contactUid, name: c.name });
      }
    }
    if (editingList) {
      for (const mUid of editingList.memberIds || []) {
        if (
          mUid &&
          mUid !== editingList.ownerId &&
          mUid !== currentUserId &&
          !map.has(mUid)
        ) {
          map.set(mUid, { uid: mUid, name: 'Учасник списку' });
        }
      }
    }
    return Array.from(map.values());
  }, [familyContacts, editingList, currentUserId]);

  const sharedParticipants = useMemo(() => {
    if (!editingList) return [];
    const ownerIsMe =
      Boolean(currentUserId) && editingList.ownerId === currentUserId;
    const ownerDisplayName = ownerIsMe
      ? 'Ви'
      : familyContacts.find((c) => c.contactUid === editingList.ownerId)
          ?.name ||
        editingList.ownerName ||
        'Власник';

    const list: { uid: string; name: string; roleLabel: string; isMe: boolean }[] = [
      {
        uid: editingList.ownerId,
        name: ownerDisplayName,
        roleLabel: 'Власник',
        isMe: ownerIsMe,
      },
    ];

    const seen = new Set<string>([editingList.ownerId]);
    for (const mUid of editingList.memberIds || []) {
      if (!mUid || seen.has(mUid)) continue;
      seen.add(mUid);
      const isMe = Boolean(currentUserId) && mUid === currentUserId;
      const resolvedName = isMe
        ? 'Ви'
        : familyContacts.find((c) => c.contactUid === mUid)?.name ||
          'Учасник списку';
      list.push({
        uid: mUid,
        name: resolvedName,
        roleLabel: 'Учасник',
        isMe,
      });
    }

    return list;
  }, [editingList, currentUserId, familyContacts]);

  if (!isOpen) return null;

  const toggleContactMember = (contactUid: string) => {
    if (!isOwner) return;
    setSelectedMemberIds((prev) => {
      if (prev.includes(contactUid)) {
        return prev.filter((id) => id !== contactUid);
      }
      if (prev.length >= 9) return prev; // Max 10 total including owner
      return [...prev, contactUid];
    });
  };

  const toggleFamilyTag = (tag: string) => {
    if (!isOwner) return;
    setFamilyTags((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((t) => t !== tag);
      }
      if (prev.length >= 10) return prev;
      return [...prev, tag];
    });
  };

  const handleAddCustomTag = () => {
    if (!isOwner) return;
    const clean = customTag.trim().slice(0, 40);
    if (!clean || familyTags.includes(clean) || familyTags.length >= 10) return;
    setFamilyTags((prev) => [...prev, clean]);
    setCustomTag('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !title.trim()) return;
    setSaving(true);
    try {
      const ownerUid = editingList?.ownerId || currentUserId || 'local_user';
      const nextMemberIds = isSharedWithFamily
        ? Array.from(new Set([ownerUid, ...selectedMemberIds])).slice(0, 10)
        : [ownerUid];

      const selectedContactNames = selectableContacts
        .filter((c) => selectedMemberIds.includes(c.uid))
        .map((c) => c.name.slice(0, 40));

      const nextTags = isSharedWithFamily
        ? Array.from(
            new Set([...selectedContactNames, ...familyTags])
          ).slice(0, 10)
        : [];

      await onSave({
        title: title.trim().slice(0, 80),
        color,
        isSharedWithFamily,
        familyTags: nextTags,
        memberIds: nextMemberIds,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain"
      onClick={onClose}
    >
      <div
        ref={sheetRef}
        className="w-full max-w-md bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-stone-800 max-h-[90vh] flex flex-col overflow-hidden shadow-2xl overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="flex items-center justify-between px-6 pt-4 pb-3 border-b border-stone-200 dark:border-stone-800">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            {editingList ? 'Налаштування списку' : 'Новий список покупок'}
          </h2>
          <button
            onClick={onClose}
            aria-label="Закрити"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {!isOwner && editingList && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs text-stone-700 dark:text-stone-200 leading-relaxed">
                Ви учасник цього спільного списку. Назву та список учасників може змінювати лише власник ({editingList.ownerName}).
              </p>
            </div>
          )}

          {/* List Title */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
              Назва списку *
            </label>
            <input
              ref={titleInputRef}
              type="text"
              required
              autoFocus={isOwner && !editingList}
              disabled={!isOwner}
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Наприклад: АТБ на тиждень, Сільпо, Дача..."
              className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-60"
            />
          </div>

          {/* List Color */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-2">
              Колір списку
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(Object.keys(LIST_COLORS) as ListColorKey[]).map((key) => {
                const theme = LIST_COLORS[key];
                const isSelected = color === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!isOwner}
                    onClick={() => setColor(key)}
                    className={`min-h-[46px] py-2 px-3 rounded-xl border flex items-center gap-2 text-xs font-medium text-left whitespace-normal leading-tight transition-all disabled:opacity-60 ${
                      isSelected
                        ? `${theme.borderClass} ${theme.softBgClass} ring-2 ring-amber-500/40 font-semibold text-stone-900 dark:text-stone-100`
                        : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-full shrink-0 ${theme.dotClass}`}
                    />
                    <span className="break-words">{theme.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Family Access Settings */}
          <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700/80 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Users className="w-4 h-4 text-amber-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                    Доступ для сім’ї
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Спільне редагування та оновлення в реальному часі
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={!isOwner}
                onClick={() => setIsSharedWithFamily((prev) => !prev)}
                className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center shrink-0 disabled:opacity-60 ${
                  isSharedWithFamily
                    ? 'bg-amber-600 justify-end'
                    : 'bg-stone-300 dark:bg-stone-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
            </div>

            {isSharedWithFamily && (
              <div className="pt-3 space-y-3.5 border-t border-stone-200 dark:border-stone-700/60">
                {editingList && (
                  <div className="p-3 rounded-xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-700/80 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-stone-800 dark:text-stone-200">
                        Спільний з ким:
                      </p>
                      <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-stone-400">
                        {sharedParticipants.length}{' '}
                        {sharedParticipants.length === 1
                          ? 'учасник'
                          : sharedParticipants.length < 5
                            ? 'учасники'
                            : 'учасників'}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {sharedParticipants.map((participant) => (
                        <div
                          key={participant.uid}
                          className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded-lg bg-stone-50 dark:bg-stone-800/70"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                                participant.isMe
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {participant.name.slice(0, 1).toUpperCase()}
                            </span>
                            <span className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                              {participant.name}
                            </span>
                          </div>
                          <span className="text-[11px] text-stone-500 dark:text-stone-400 shrink-0">
                            {participant.roleLabel}
                          </span>
                        </div>
                      ))}
                    </div>

                    {sharedParticipants.length === 1 && (
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-snug">
                        Поки що лише ви. Оберіть контакт нижче або надішліть код запрошення.
                      </p>
                    )}
                  </div>
                )}

                {/* Instant Share Checkboxes for Saved Contacts */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-stone-800 dark:text-stone-200 font-bold flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Поділитися одразу (без коду):</span>
                    </p>
                    {selectedMemberIds.length > 0 && (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        Обрано: {selectedMemberIds.length}
                      </span>
                    )}
                  </div>

                  {selectableContacts.length > 0 ? (
                    <div className="space-y-1.5">
                      {selectableContacts.map((contact) => {
                        const checked = selectedMemberIds.includes(contact.uid);
                        return (
                          <button
                            key={contact.uid}
                            type="button"
                            disabled={!isOwner}
                            onClick={() => toggleContactMember(contact.uid)}
                            className={`w-full min-h-[46px] px-3 py-2 rounded-xl border flex items-center justify-between gap-3 text-left transition-all disabled:opacity-60 ${
                              checked
                                ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 text-stone-900 dark:text-stone-100'
                                : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800/80'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                  checked
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                }`}
                              >
                                {contact.name.slice(0, 1).toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <span className="block text-xs font-semibold truncate">
                                  {contact.name}
                                </span>
                                <span className="block text-[10px] text-stone-500 dark:text-stone-400">
                                  {checked
                                    ? 'Побачить список одразу після збереження'
                                    : 'Натисніть, щоб відкрити доступ'}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
                                checked
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'border-stone-300 dark:border-stone-600'
                              }`}
                            >
                              {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed bg-white dark:bg-stone-900/80 p-2.5 rounded-xl border border-stone-200/80 dark:border-stone-700/70">
                      Коли ви хоча б один раз поділитеся списком через код, ця людина збережеться тут автоматично — надалі просто відмічатимете її галочкою.
                    </p>
                  )}
                </div>

                {/* Invite Code for someone new */}
                {editingList ? (
                  <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Код для нового учасника (якщо ще немає у списку):
                      </p>
                      <p className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 truncate">
                        {editingList.id}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(editingList.id);
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 2000);
                      }}
                      className="h-8 px-2.5 rounded-lg bg-white dark:bg-stone-800 border border-amber-300 dark:border-amber-700 text-xs font-medium flex items-center gap-1.5 shrink-0"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Скопійовано</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Код</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : null}

                {/* Optional Role Tags */}
                {isOwner && (
                  <div className="pt-2 border-t border-stone-200/80 dark:border-stone-700/60 space-y-2">
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                      Додаткові мітки (необов’язково):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {FAMILY_ROLE_PRESETS.map((role) => {
                        const active = familyTags.includes(role);
                        return (
                          <button
                            key={role}
                            type="button"
                            onClick={() => toggleFamilyTag(role)}
                            className={`h-7 px-2.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-amber-600 text-white'
                                : 'bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                            }`}
                          >
                            {role}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={40}
                        value={customTag}
                        onChange={(e) => setCustomTag(e.target.value)}
                        placeholder="Своя мітка..."
                        className="flex-1 h-8 px-2.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-xs text-stone-900 dark:text-stone-100"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomTag}
                        className="h-8 px-2.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        Додати
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer Buttons */}
          <div className="pt-2 flex items-center justify-between gap-3 border-t border-stone-200 dark:border-stone-800">
            {editingList && onDelete && isOwner ? (
              <button
                type="button"
                disabled={saving || deleting}
                onClick={() => setConfirmDeleteOpen(true)}
                className="h-11 px-3.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                <span>Видалити</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-4 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300 whitespace-nowrap shrink-0"
              >
                {isOwner ? 'Скасувати' : 'Закрити'}
              </button>
              {isOwner && (
                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  {saving
                    ? 'Збереження...'
                    : editingList
                      ? 'Зберегти зміни'
                      : 'Створити список'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>

      {confirmDeleteOpen && editingList && onDelete && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain"
          onClick={() => !deleting && setConfirmDeleteOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-5 sm:p-6 space-y-4 shadow-2xl overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                  Видалити список?
                </h3>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                aria-label="Закрити"
                className="min-w-[38px] min-h-[38px] -mr-1.5 -mt-1 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 disabled:opacity-60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              Ви впевнені, що хочете видалити список{' '}
              <span className="font-bold text-stone-900 dark:text-stone-100">
                «{editingList.title}»
              </span>{' '}
              та всі товари в ньому? Цю дію неможливо скасувати.
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="h-11 rounded-2xl border border-stone-300 dark:border-stone-700 text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors disabled:opacity-60"
              >
                Скасувати
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await onDelete(editingList.id);
                    setConfirmDeleteOpen(false);
                    onClose();
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="h-11 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {deleting ? 'Видалення...' : 'Так, видалити'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
