'use client';

import { useState } from 'react';
import { AlertTriangle, Edit2, Minus, Package, Plus } from 'lucide-react';
import { fmtKES, num } from '@/lib/utils';
import type { EditableInventoryItem } from './product-edit-dialog';

interface Props {
  item: EditableInventoryItem;
  isAdmin: boolean;
  adjusting: boolean;
  onEdit: (item: EditableInventoryItem) => void;
  onQuickAdd: (item: EditableInventoryItem) => void;
  onQuickReduce: (item: EditableInventoryItem) => void;
}

export function ProductCard({ item, isAdmin, adjusting, onEdit, onQuickAdd, onQuickReduce }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  const unit = String(item.unit || '').trim().toUpperCase();
  const isService = unit === 'CARWASH';
  const canAddStock = unit === 'STORE' || unit === 'LOUNGE';
  const stock = num(item.stock_level);
  const min = num(item.min_stock);
  const isOut = !isService && item.track_stock !== false && stock <= 0;
  const isLow = !isService && item.track_stock !== false && stock > 0 && stock <= min;

  return (
    <article className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:border-[#FED7AA] ${item.archived ? 'border-zinc-200 opacity-70' : 'border-zinc-200/80'}`}>
      <div className="relative flex h-40 items-center justify-center border-b border-zinc-100 bg-[#FAF9F7] p-3">
        {item.image_url?.trim() && !imgFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.image_url}
            alt={item.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain"
          />
        ) : (
          <Package className="h-10 w-10 text-zinc-300" aria-hidden="true" />
        )}
        <div className="absolute left-3 top-3">
          {item.archived ? (
            <span className="rounded-full bg-zinc-200 px-2.5 py-0.5 text-[10px] font-bold text-zinc-700">Archived</span>
          ) : isOut ? (
            <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-700">Out of Stock</span>
          ) : isLow ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 text-[10px] font-bold text-[#C2410C]">
              <AlertTriangle className="h-3 w-3" /> Low Stock
            </span>
          ) : (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">In Stock</span>
          )}
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => onEdit(item)}
            aria-label={`Edit ${item.name}`}
            className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 shadow-sm hover:border-[#FF6A00] hover:bg-[#FFF7ED] hover:text-[#C2410C]"
          >
            <Edit2 className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
          {item.category || 'Uncategorised'} · {isService ? 'Service' : item.unit || '—'}
        </p>
        <h3 className="mt-1 line-clamp-2 text-sm font-bold text-zinc-900">{item.name}</h3>
        {item.barcode && <p className="mt-0.5 font-mono text-[11px] text-zinc-400">{item.barcode}</p>}

        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <p className="text-base font-black tabular-nums text-[#FF6A00]">{fmtKES(num(item.price))}</p>
          {!isService && (
            <div className="flex items-center gap-1.5">
              {isAdmin && (
                <button
                  type="button"
                  disabled={adjusting || stock <= 0}
                  onClick={() => onQuickReduce(item)}
                  aria-label={`Reduce stock for ${item.name}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
              )}
              <span className={`min-w-[2rem] text-center text-sm font-bold tabular-nums ${isOut ? 'text-red-600' : isLow ? 'text-[#C2410C]' : 'text-zinc-900'}`}>
                {stock}
              </span>
              {isAdmin && canAddStock && (
                <button
                  type="button"
                  disabled={adjusting}
                  onClick={() => onQuickAdd(item)}
                  aria-label={`Add stock for ${item.name}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
