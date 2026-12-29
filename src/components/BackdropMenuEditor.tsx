import { useState } from 'react';
import {
  Camera,
  Check,
  Edit3,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { DISH_IMAGES, HERO_BANNER_IMAGE } from '../data/defaultMenu';
import {
  MENU_CATEGORIES,
  MenuCategory,
  MenuItem,
  SpiceLevel,
} from '../types';
import { DishMedia, VegIndicator } from './DishMedia';

const PHOTO_PRESETS = [
  { label: 'Dosa', url: DISH_IMAGES.gheeRoast },
  { label: 'Biryani', url: DISH_IMAGES.biryani },
  { label: 'Idli Vada', url: DISH_IMAGES.idliVada },
  { label: 'Parotta', url: DISH_IMAGES.parotta },
  { label: 'Coffee', url: DISH_IMAGES.filterCoffee },
  { label: 'Thali / Feast', url: HERO_BANNER_IMAGE },
];

async function compressAndUploadPhoto(file: File, chefToken: string): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxW = 800;
        const maxH = 600;
        let w = img.width;
        let h = img.height;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.max(1, Math.round(w * ratio));
        h = Math.max(1, Math.round(h * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser canvas unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

  const res = await fetch('/api/upload-dish-photo', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${chefToken}`,
    },
    body: JSON.stringify({ dataUrl }),
  });
  const json = await res.json();
  if (!res.ok || !json.url) {
    throw new Error(json.error || 'Photo upload failed.');
  }
  return String(json.url);
}

function DishPhotoPicker({
  value,
  dishName,
  category,
  chefToken,
  onChange,
}: {
  value: string;
  dishName: string;
  category: MenuCategory;
  chefToken: string;
  onChange: (nextUrl: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const uploadedUrl = await compressAndUploadPhoto(file, chefToken);
      onChange(uploadedUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  return (
    <div className="p-3 bg-white border border-[#E5E7EB] rounded-lg space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-[#1C1C1C]">Dish Photo</span>
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1C1C1C] hover:bg-black text-white text-xs font-bold rounded-lg cursor-pointer">
          <Camera className="w-3.5 h-3.5" />
          {uploading ? 'Uploading...' : 'Upload Own Photo'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={uploading}
            onChange={(e) => void handleFileSelect(e)}
            className="hidden"
          />
        </label>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <DishMedia
          imageKey={value}
          name={dishName || 'Preview'}
          category={category}
          className="w-24 h-18 rounded-lg shrink-0 border border-[#E5E7EB]"
        />
        <div className="flex-1 w-full space-y-2">
          <input
            type="text"
            maxLength={300}
            value={value.startsWith('svg:') ? '' : value}
            onChange={(e) => onChange(e.target.value || 'svg:custom')}
            placeholder="Or paste any photo link (https://...)"
            className="w-full px-3 py-1.5 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#E23744]"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-[#6B7280] mr-1">Quick pick:</span>
            {PHOTO_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChange(preset.url)}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded border cursor-pointer ${
                  value === preset.url
                    ? 'border-[#E23744] bg-[#FFF5F6] text-[#E23744]'
                    : 'border-[#E5E7EB] bg-[#F8F9FA] text-[#4B5563] hover:text-[#1C1C1C]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          {uploadError && <p className="text-[11px] text-[#DC2626]">{uploadError}</p>}
        </div>
      </div>
    </div>
  );
}

interface BackdropMenuEditorProps {
  chefToken: string;
  menuItems: MenuItem[];
  hasFirestoreMenu: boolean;
  announcement: string;
  savingSettings: boolean;
  onUpdateAnnouncement: (text: string) => Promise<void>;
  onEnsureSynced: () => Promise<void>;
  onSaveItem: (item: MenuItem) => Promise<void>;
  onToggleAvailability: (item: MenuItem) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

export function BackdropMenuEditor({
  chefToken,
  menuItems,
  hasFirestoreMenu,
  announcement,
  savingSettings,
  onUpdateAnnouncement,
  onEnsureSynced,
  onSaveItem,
  onToggleAvailability,
  onDeleteItem,
}: BackdropMenuEditorProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MenuCategory | 'All'>('All');
  const [announcementDraft, setAnnouncementDraft] = useState(announcement);

  // Quick inline price drafts per item ID
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedToastId, setSavedToastId] = useState<string | null>(null);

  // Full inline edit state
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [aiWritingEdit, setAiWritingEdit] = useState(false);

  // Quick add new dish state
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<MenuCategory>('Dosas & Tiffins');
  const [newPrice, setNewPrice] = useState('150');
  const [newDesc, setNewDesc] = useState('');
  const [newVeg, setNewVeg] = useState(true);
  const [newSpice, setNewSpice] = useState<SpiceLevel>('Medium');
  const [newPrep, setNewPrep] = useState('15');
  const [newBest, setNewBest] = useState(false);
  const [newImageKey, setNewImageKey] = useState<string>(DISH_IMAGES.gheeRoast);
  const [aiWritingNew, setAiWritingNew] = useState(false);
  const [creatingNew, setCreatingNew] = useState(false);

  const filtered = menuItems.filter((item) => {
    if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function markSaved(id: string) {
    setSavedToastId(id);
    setTimeout(() => setSavedToastId(null), 1600);
  }

  async function handleQuickPriceStep(item: MenuItem, delta: number) {
    const current = Number(priceDrafts[item.id] ?? item.price) || item.price;
    const nextPrice = Math.max(10, current + delta);
    setPriceDrafts((prev) => ({ ...prev, [item.id]: String(nextPrice) }));
    setSavingId(item.id);
    try {
      await onEnsureSynced();
      await onSaveItem({ ...item, price: nextPrice });
      markSaved(item.id);
    } finally {
      setSavingId(null);
    }
  }

  async function handleQuickPriceSave(item: MenuItem) {
    const raw = priceDrafts[item.id];
    const parsed = Math.max(10, Math.min(50000, Number(raw ?? item.price) || item.price));
    setSavingId(item.id);
    try {
      await onEnsureSynced();
      await onSaveItem({ ...item, price: parsed });
      setPriceDrafts((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
      markSaved(item.id);
    } finally {
      setSavingId(null);
    }
  }

  async function handleSaveEditedItem(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    setSavingId(editingItem.id);
    try {
      await onEnsureSynced();
      await onSaveItem(editingItem);
      markSaved(editingItem.id);
      setEditingItem(null);
    } finally {
      setSavingId(null);
    }
  }

  async function generateDescription(
    name: string,
    category: MenuCategory,
    isVeg: boolean,
    onResult: (data: { description: string; spiceLevel: SpiceLevel; prepMinutes: number }) => void,
    setBusy: (v: boolean) => void,
  ) {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/ai/dish-copy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${chefToken}`,
        },
        body: JSON.stringify({ name, category, isVeg }),
      });
      const data = await res.json();
      if (res.ok && data.description) {
        onResult({
          description: data.description,
          spiceLevel: data.spiceLevel || 'Medium',
          prepMinutes: Number(data.prepMinutes) || 15,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateNewDish(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newDesc.trim()) return;
    setCreatingNew(true);
    const cleanId =
      'msk-' +
      newName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 44) +
      '-' +
      Math.floor(100 + Math.random() * 900);

    try {
      await onEnsureSynced();
      await onSaveItem({
        id: cleanId,
        name: newName.trim().slice(0, 100),
        category: newCat,
        description: newDesc.trim().slice(0, 400),
        price: Math.max(10, Number(newPrice) || 150),
        isVeg: newVeg,
        isAvailable: true,
        isBestseller: newBest,
        spiceLevel: newSpice,
        prepMinutes: Math.max(5, Math.min(120, Number(newPrep) || 15)),
        imageKey: (newImageKey || 'svg:custom').trim().slice(0, 300),
      });
      setNewName('');
      setNewDesc('');
      setNewImageKey(DISH_IMAGES.gheeRoast);
      setShowAdd(false);
    } finally {
      setCreatingNew(false);
    }
  }

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#F0F0F0]">
        <div>
          <h2 className="text-lg font-bold text-[#1C1C1C]">
            Quick Menu & Food Item Editor
          </h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Tap any price, toggle Sold Out in 1 tap, or edit dish details. Changes sync instantly to the Mallis South Kitchen customer app.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#E23744] hover:bg-[#cb2835] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
        >
          {showAdd ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showAdd ? 'Cancel' : 'Add Food Item'}
        </button>
      </div>

      {/* Add New Dish Form */}
      {showAdd && (
        <form
          onSubmit={handleCreateNewDish}
          className="p-5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl space-y-4"
        >
          <p className="text-xs font-bold text-[#1C1C1C]">New Dish for Customer App</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              maxLength={100}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Dish Name (e.g. Ragi Mudde & Mutton Curry)"
              className="sm:col-span-2 px-3 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg"
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as MenuCategory)}
              className="px-3 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg"
            >
              {MENU_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-[#6B7280]">
                Dish Description
              </span>
              <button
                type="button"
                disabled={!newName.trim() || aiWritingNew}
                onClick={() =>
                  void generateDescription(
                    newName,
                    newCat,
                    newVeg,
                    (d) => {
                      setNewDesc(d.description);
                      setNewSpice(d.spiceLevel);
                      setNewPrep(String(d.prepMinutes));
                    },
                    setAiWritingNew,
                  )
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#E23744] hover:underline cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiWritingNew ? 'Writing...' : 'Auto-Write with AI'}
              </button>
            </div>
            <textarea
              required
              rows={2}
              maxLength={400}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short appetizing description for customers..."
              className="w-full px-3 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg resize-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] text-[#6B7280] mb-1">Price (₹)</label>
              <input
                type="number"
                min={10}
                max={50000}
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#6B7280] mb-1">Prep (mins)</label>
              <input
                type="number"
                min={1}
                max={120}
                value={newPrep}
                onChange={(e) => setNewPrep(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#6B7280] mb-1">Spice</label>
              <select
                value={newSpice}
                onChange={(e) => setNewSpice(e.target.value as SpiceLevel)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg"
              >
                <option value="Mild">Mild</option>
                <option value="Medium">Medium</option>
                <option value="Spicy">Spicy</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newVeg}
                  onChange={(e) => setNewVeg(e.target.checked)}
                />
                Pure Veg
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newBest}
                  onChange={(e) => setNewBest(e.target.checked)}
                />
                Bestseller
              </label>
            </div>
          </div>

          <DishPhotoPicker
            value={newImageKey}
            dishName={newName}
            category={newCat}
            chefToken={chefToken}
            onChange={setNewImageKey}
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creatingNew}
              className="px-5 py-2 bg-[#1C1C1C] text-white text-xs font-bold rounded-lg hover:bg-black cursor-pointer"
            >
              {creatingNew ? 'Adding Dish...' : 'Publish Dish to Customer App'}
            </button>
          </div>
        </form>
      )}

      {/* Search + Category + Announcement */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a dish to change price or stock..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#F8F8F8] border border-[#E5E7EB] rounded-xl focus:bg-white focus:outline-none focus:border-[#E23744]"
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto">
          {(['All', ...MENU_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#1C1C1C] text-white'
                  : 'bg-[#F4F4F5] text-[#6B7280] hover:text-[#1C1C1C]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 py-3 border-y border-[#F0F0F0]">
        <input
          type="text"
          maxLength={200}
          value={announcementDraft}
          onChange={(e) => setAnnouncementDraft(e.target.value)}
          placeholder="Your Tagline on Home Screen (use 'Headline | Tagline' to customize both)"
          className="flex-1 min-w-[220px] px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
        />
        <button
          type="button"
          disabled={savingSettings}
          onClick={() => void onUpdateAnnouncement(announcementDraft)}
          className="px-4 py-2 text-xs font-semibold bg-white border border-[#E2E2E2] rounded-lg hover:border-[#1C1C1C] cursor-pointer"
        >
          Save Tagline
        </button>
      </div>

      {/* Visual Quick-Edit Dish Cards */}
      <div className="space-y-3">
        {filtered.map((item) => {
          const isEditing = editingItem?.id === item.id;
          const draftPrice = priceDrafts[item.id] ?? String(item.price);
          const priceChanged = Number(draftPrice) !== item.price;

          return (
            <div
              key={item.id}
              className={`border rounded-xl p-4 transition-colors ${
                item.isAvailable
                  ? 'border-[#E5E7EB] bg-white'
                  : 'border-[#FECACA] bg-[#FFFBFB]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <DishMedia
                    imageKey={item.imageKey}
                    name={item.name}
                    category={item.category}
                    className="w-16 h-12 rounded-lg shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <VegIndicator isVeg={item.isVeg} />
                      <h3 className="text-sm font-bold text-[#1C1C1C] truncate">
                        {item.name}
                      </h3>
                      {savedToastId === item.id && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16A34A]">
                          <Check className="w-3 h-3" />
                          Saved
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      {item.category} · {item.spiceLevel} · {item.prepMinutes}m prep
                      {item.isBestseller ? ' · Bestseller' : ''}
                    </p>
                  </div>
                </div>

                {/* 1-Tap Controls: Quick Price + Stock + Edit */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center border border-[#E2E2E2] rounded-lg bg-[#F8F9FA] overflow-hidden">
                    <button
                      type="button"
                      disabled={savingId === item.id}
                      onClick={() => void handleQuickPriceStep(item, -10)}
                      title="Decrease ₹10"
                      className="px-2 py-1.5 text-[#6B7280] hover:text-[#1C1C1C] hover:bg-[#EFEFEF] cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="pl-2 text-xs text-[#6B7280]">₹</span>
                    <input
                      type="number"
                      min={10}
                      max={50000}
                      value={draftPrice}
                      onChange={(e) =>
                        setPriceDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      className="w-16 py-1.5 px-1 text-xs font-bold text-[#1C1C1C] bg-transparent focus:outline-none tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={savingId === item.id}
                      onClick={() => void handleQuickPriceStep(item, 10)}
                      title="Increase ₹10"
                      className="px-2 py-1.5 text-[#6B7280] hover:text-[#1C1C1C] hover:bg-[#EFEFEF] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {priceChanged && (
                    <button
                      type="button"
                      disabled={savingId === item.id}
                      onClick={() => void handleQuickPriceSave(item)}
                      className="px-3 py-1.5 bg-[#1C1C1C] text-white text-xs font-bold rounded-lg hover:bg-black cursor-pointer"
                    >
                      Save ₹
                    </button>
                  )}

                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.isAvailable}
                    onClick={() => void onToggleAvailability(item)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                      item.isAvailable
                        ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                        : 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
                    }`}
                  >
                    <span
                      className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                        item.isAvailable ? 'bg-[#16A34A]' : 'bg-[#D1D5DB]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                          item.isAvailable ? 'translate-x-3.5' : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                    {item.isAvailable ? 'In Stock' : 'Out of Stock'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingItem(isEditing ? null : { ...item })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#1C1C1C] bg-[#F4F4F5] hover:bg-[#E5E7EB] rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {isEditing ? 'Close' : 'Edit'}
                  </button>
                </div>
              </div>

              {/* Expanded Full Dish Editor */}
              {isEditing && editingItem && (
                <form
                  onSubmit={handleSaveEditedItem}
                  className="mt-4 pt-4 border-t border-[#EAEAEA] space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-[#6B7280] mb-1">
                        Dish Name
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={editingItem.name}
                        onChange={(e) =>
                          setEditingItem({ ...editingItem, name: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6B7280] mb-1">
                        Category
                      </label>
                      <select
                        value={editingItem.category}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            category: e.target.value as MenuCategory,
                          })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
                      >
                        {MENU_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-[#6B7280]">Description</label>
                      <button
                        type="button"
                        disabled={aiWritingEdit}
                        onClick={() =>
                          void generateDescription(
                            editingItem.name,
                            editingItem.category,
                            editingItem.isVeg,
                            (d) =>
                              setEditingItem({
                                ...editingItem,
                                description: d.description,
                                spiceLevel: d.spiceLevel,
                                prepMinutes: d.prepMinutes,
                              }),
                            setAiWritingEdit,
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#E23744] hover:underline cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {aiWritingEdit ? 'Rewriting...' : 'Rewrite with AI'}
                      </button>
                    </div>
                    <textarea
                      required
                      rows={2}
                      maxLength={400}
                      value={editingItem.description}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, description: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-center">
                    <div>
                      <label className="block text-[11px] text-[#6B7280] mb-1">Price (₹)</label>
                      <input
                        type="number"
                        min={10}
                        max={50000}
                        value={editingItem.price}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            price: Math.max(10, Number(e.target.value) || 10),
                          })
                        }
                        className="w-full px-3 py-1.5 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6B7280] mb-1">Prep (m)</label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={editingItem.prepMinutes}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            prepMinutes: Math.max(1, Number(e.target.value) || 10),
                          })
                        }
                        className="w-full px-3 py-1.5 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6B7280] mb-1">Spice</label>
                      <select
                        value={editingItem.spiceLevel}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            spiceLevel: e.target.value as SpiceLevel,
                          })
                        }
                        className="w-full px-3 py-1.5 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
                      >
                        <option value="Mild">Mild</option>
                        <option value="Medium">Medium</option>
                        <option value="Spicy">Spicy</option>
                      </select>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs pt-4 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingItem.isVeg}
                        onChange={(e) =>
                          setEditingItem({ ...editingItem, isVeg: e.target.checked })
                        }
                      />
                      Pure Veg
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs pt-4 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingItem.isBestseller}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            isBestseller: e.target.checked,
                          })
                        }
                      />
                      Bestseller
                    </label>
                  </div>

                  <DishPhotoPicker
                    value={editingItem.imageKey}
                    dishName={editingItem.name}
                    category={editingItem.category}
                    chefToken={chefToken}
                    onChange={(nextUrl) =>
                      setEditingItem({ ...editingItem, imageKey: nextUrl })
                    }
                  />

                  <div className="flex items-center justify-between pt-2">
                    {hasFirestoreMenu ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(null);
                          void onDeleteItem(item.id);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove Dish
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      disabled={savingId === item.id}
                      className="px-5 py-2 bg-[#E23744] hover:bg-[#cb2835] text-white text-xs font-bold rounded-lg cursor-pointer"
                    >
                      {savingId === item.id ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
