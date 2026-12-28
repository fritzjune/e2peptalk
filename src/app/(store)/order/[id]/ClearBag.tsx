'use client';
import { useEffect } from 'react';
import { cartActions } from '@/components/cart';

export default function ClearBag() {
  useEffect(() => { cartActions.clear(); }, []);
  return null;
}
