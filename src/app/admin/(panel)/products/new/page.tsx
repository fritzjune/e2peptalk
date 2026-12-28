import { requireAdmin } from '@/lib/auth';
import { Notice, type Flash } from '../../../ui';
import ProductForm from '../ProductForm';

export default async function NewProduct({ searchParams }: { searchParams: Flash }) {
  await requireAdmin();
  return <><h1 className="mb-6 text-4xl">New product</h1><Notice {...await searchParams} /><ProductForm /></>;
}
