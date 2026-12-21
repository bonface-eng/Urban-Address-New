import { createClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/supabase/config';
import {
  LandingPage,
  type LandingBranch,
  type LandingCatalogueItem,
  type LandingReview,
} from '@/components/marketing/landing-page';

export const revalidate = 300;

const FALLBACK_BRANCH: LandingBranch = {
  id: 'default',
  name: 'Naka Center Branch',
  address: 'Main Highway, Naka Center, Nakuru, Kenya',
  phone: '0789622622',
};

const FALLBACK_CATALOGUE: LandingCatalogueItem[] = [
  { id: 'cw-1', name: 'Executive Exterior & Interior Wash', category: 'Wash', price: 600, unit: 'CARWASH', image: '/assets/landing/hero3.png', isAvailable: true },
  { id: 'cw-2', name: 'Engine Bay Cleaning & Dressing', category: 'Engine', price: 800, unit: 'CARWASH', image: '/assets/landing/hero3.png', isAvailable: true },
  { id: 'cw-3', name: 'Full Interior Detailing', category: 'Detailing', price: 2500, unit: 'CARWASH', image: '/assets/landing/hero.jpeg', isAvailable: true },
  { id: 'cw-4', name: 'Carpet Deep Clean', category: 'Carpet', price: 500, unit: 'CARWASH', image: '/assets/landing/hero3.png', isAvailable: true },
  { id: 'lg-1', name: 'Freshly Brewed African Tea', category: 'Hot Drinks', price: 150, unit: 'LOUNGE', image: '/assets/landing/lounge.jpg', isAvailable: true },
  { id: 'lg-2', name: 'House Coffee & Bites', category: 'Lounge', price: 250, unit: 'LOUNGE', image: '/assets/landing/lounge.jpg', isAvailable: true },
  { id: 'lg-3', name: 'Chilled Soft Drinks & Juices', category: 'Drinks', price: 150, unit: 'LOUNGE', image: '/assets/landing/lounge.jpg', isAvailable: true },
  { id: 'lg-4', name: 'Grill & Lounge Specials', category: 'Food', price: 750, unit: 'LOUNGE', image: '/assets/landing/lounge.jpg', isAvailable: true },
  { id: 'st-1', name: 'Dashboard Polish & Protectant', category: 'Car Care', price: 650, unit: 'STORE', image: '/assets/landing/auto.png', isAvailable: true },
  { id: 'st-2', name: 'Tyre Shine & Wheel Cleaner', category: 'Car Care', price: 550, unit: 'STORE', image: '/assets/landing/auto.jpeg', isAvailable: true },
  { id: 'st-3', name: 'Microfibre Detailing Towels', category: 'Accessories', price: 350, unit: 'STORE', image: '/assets/landing/auto.png', isAvailable: true },
  { id: 'st-4', name: 'Premium Air Fresheners', category: 'Accessories', price: 250, unit: 'STORE', image: '/assets/landing/auto.jpeg', isAvailable: true },
];

export default async function HomePage() {
  let isSignedInStaff = false;
  let reviews: LandingReview[] = [];
  let catalogue: LandingCatalogueItem[] = FALLBACK_CATALOGUE;
  let branch: LandingBranch = FALLBACK_BRANCH;

  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    // Check signed-in user without redirecting away from the public landing page.
    try {
      const serverClient = await createSupabaseServerClient();
      const { data: { user } } = await serverClient.auth.getUser();
      if (user) isSignedInStaff = true;
    } catch {
      // Public visitors remain on landing page seamlessly.
    }

    // Read-only anon queries for public landing content (with safe static fallbacks when RLS blocks anon).
    try {
      const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const [revRes, svcRes, branchRes] = await Promise.all([
        anon.from('reviews').select('id, user_name, rating, comment').order('timestamp_ms', { ascending: false }).limit(9),
        anon.from('carwash_services').select('id, name, category, price').eq('is_active', true).order('sort_order', { ascending: true }).limit(4),
        anon.from('branches').select('id, name, phone, location, is_primary').eq('status', 'ACTIVE').limit(5),
      ]);

      if (!revRes.error && Array.isArray(revRes.data)) {
        reviews = revRes.data.map((r) => ({
          id: String(r.id),
          userName: String(r.user_name || 'Urban Guest'),
          rating: Number(r.rating) || 5,
          comment: String(r.comment || ''),
        }));
      }

      if (!svcRes.error && Array.isArray(svcRes.data) && svcRes.data.length > 0) {
        const liveServices: LandingCatalogueItem[] = svcRes.data.map((s) => ({
          id: String(s.id),
          name: String(s.name || 'Service'),
          category: String(s.category || 'Car Wash'),
          price: Number(s.price) || 0,
          unit: 'CARWASH',
          image: '/assets/landing/hero3.png',
          isAvailable: true,
        }));
        catalogue = [
          ...liveServices,
          ...FALLBACK_CATALOGUE.filter((item) => item.unit !== 'CARWASH'),
        ];
      }

      if (!branchRes.error && Array.isArray(branchRes.data) && branchRes.data.length > 0) {
        const primary = branchRes.data.find((b) => b.is_primary) || branchRes.data[0];
        const loc = (primary.location || {}) as { address?: string; town?: string; country?: string };
        const formattedAddr = [loc.address, loc.town, loc.country].filter(Boolean).join(', ');
        branch = {
          id: String(primary.id),
          name: String(primary.name || FALLBACK_BRANCH.name),
          address: formattedAddr || FALLBACK_BRANCH.address,
          phone: String(primary.phone || FALLBACK_BRANCH.phone),
        };
      }
    } catch {
      // Fall back to safe static marketing content if public read is unavailable.
    }
  }

  return (
    <LandingPage
      catalogue={catalogue}
      reviews={reviews}
      branch={branch}
      isSignedInStaff={isSignedInStaff}
    />
  );
}
