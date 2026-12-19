'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Car,
  CheckCircle2,
  Coffee,
  Globe,
  LayoutDashboard,
  Mail,
  MapPin,
  Phone,
  Quote,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { cn, fmtKES } from '@/lib/utils';

export type LandingCatalogueItem = {
  id: string;
  name: string;
  category: string;
  price: number;
  unit: 'LOUNGE' | 'STORE' | 'CARWASH';
  image: string;
  isAvailable: boolean;
};

export type LandingReview = {
  id: string;
  userName: string;
  rating: number;
  comment: string;
};

export type LandingBranch = {
  id: string;
  name: string;
  address: string;
  phone: string;
};

const HERO_SLIDES = [
  {
    image: '/assets/landing/lounge.jpg',
    alt: 'Urban Auto Express executive lounge in Nakuru',
    eyebrow: 'A PLACE TO PAUSE',
    title: 'YOUR LOUNGE.',
    accent: 'YOUR MOMENT.',
    description: 'Take a well-earned break with refreshing drinks, great bites and warm hospitality.',
    action: 'Explore the lounge',
    href: '#lounge',
  },
  {
    image: '/assets/landing/hero3.png',
    alt: 'Vehicle care and detailing at Urban Auto Express',
    eyebrow: 'CARE WITHOUT COMPROMISE',
    title: 'EXPERT.',
    accent: 'DETAILING.',
    description: 'Professional vehicle care, careful finishing and attention to every detail.',
    action: 'View detailing services',
    href: '#carwash',
  },
  {
    image: '/assets/landing/auto.png',
    alt: 'Automotive accessories at Urban Auto Express',
    eyebrow: 'QUALITY FOR EVERY JOURNEY',
    title: 'QUALITY.',
    accent: 'PARTS.',
    description: 'Discover automotive essentials and accessories selected for your vehicle.',
    action: 'Browse accessories',
    href: '#store',
  },
] as const;

const DEPARTMENTS = [
  {
    id: 'lounge',
    title: 'Food & Drinks',
    subtitle: 'Relax and recharge',
    description: 'Fresh food, refreshing drinks and a comfortable place to pause.',
    image: '/assets/landing/lounge.jpg',
    href: '#lounge',
    action: 'Explore food & drinks',
  },
  {
    id: 'store',
    title: 'Accessories Store',
    subtitle: 'Quality for every journey',
    description: 'Automotive accessories and essentials selected for your vehicle.',
    image: '/assets/landing/auto.jpeg',
    href: '#store',
    action: 'Shop accessories',
  },
  {
    id: 'carwash',
    title: 'Car Wash & Detailing',
    subtitle: 'Care without compromise',
    description: 'Professional vehicle cleaning and detailing services.',
    image: '/assets/landing/hero3.png',
    href: '#carwash',
    action: 'View services',
  },
] as const;

export function LandingPage({
  catalogue,
  reviews,
  branch,
  isSignedInStaff,
}: {
  catalogue: LandingCatalogueItem[];
  reviews: LandingReview[];
  branch: LandingBranch;
  isSignedInStaff: boolean;
}) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (media.matches) return;
    const timer = window.setInterval(() => {
      setCurrentSlide((c) => (c + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const slide = HERO_SLIDES[currentSlide];
  const loungeItems = catalogue.filter((i) => i.unit === 'LOUNGE').slice(0, 4);
  const storeItems = catalogue.filter((i) => i.unit === 'STORE').slice(0, 4);
  const carwashItems = catalogue.filter((i) => i.unit === 'CARWASH').slice(0, 4);

  const sections = [
    { id: 'lounge', title: 'Lounge favourites', description: 'Drinks and bites for your time at the lounge.', items: loungeItems },
    { id: 'store', title: 'Store & Auto Accessories', description: 'Everyday essentials and vehicle-care accessories.', items: storeItems },
    { id: 'carwash', title: 'Detailing services', description: 'Professional care for a cleaner, better-finished vehicle.', items: carwashItems },
  ];

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-zinc-800">
      {/* Public Sticky Header (No Dashboard Sidebar) */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
          <Link href="/" className="inline-flex min-h-11 items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF6A00]" aria-label="Urban Auto Express home">
            <Image
              src="/assets/landing/logo.png"
              alt="Urban Auto Express"
              width={140}
              height={40}
              priority
              className="h-9 w-auto object-contain"
            />
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
            <a href="#departments" className="text-xs font-bold uppercase tracking-[0.14em] text-zinc-600 transition hover:text-[#FF6A00]">Departments</a>
            <a href="#marketplace" className="text-xs font-bold uppercase tracking-[0.14em] text-zinc-600 transition hover:text-[#FF6A00]">Catalogue</a>
            <a href="#reviews" className="text-xs font-bold uppercase tracking-[0.14em] text-zinc-600 transition hover:text-[#FF6A00]">Reviews</a>
            <a href="#visit" className="text-xs font-bold uppercase tracking-[0.14em] text-zinc-600 transition hover:text-[#FF6A00]">Visit Us</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {isSignedInStaff ? (
              <Link
                href="/dashboard"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#FF6A00] px-4 text-[11px] font-black uppercase tracking-[0.12em] text-white shadow-sm shadow-orange-200 transition hover:bg-[#EA580C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6A00]"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Go to dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/signup"
                  className="hidden min-h-[40px] items-center rounded-md border border-zinc-300 bg-white px-4 text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-800 transition hover:border-[#FF6A00] hover:bg-[#FFF7ED] hover:text-[#C2410C] sm:inline-flex"
                >
                  Create a Staff Account
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-[40px] items-center rounded-md bg-[#FF6A00] px-4 text-[11px] font-black uppercase tracking-[0.12em] text-white shadow-sm shadow-orange-200 transition hover:bg-[#EA580C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6A00]"
                >
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero Carousel */}
        <section
          className="relative isolate overflow-hidden bg-[#F7F4EF]"
          aria-roledescription="carousel"
          aria-label="Featured Urban Auto Express departments"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
          }}
        >
          <div className="relative h-[min(76svh,760px)] min-h-[540px]">
            {HERO_SLIDES.map((item, idx) => (
              <div
                key={item.eyebrow}
                aria-hidden={currentSlide !== idx}
                className={cn(
                  'absolute inset-0 transition-opacity duration-700',
                  currentSlide === idx ? 'z-10 opacity-100' : 'pointer-events-none z-0 opacity-0'
                )}
              >
                <Image
                  src={item.image}
                  alt={item.alt}
                  fill
                  priority={idx === 0}
                  loading={idx === 0 ? undefined : 'lazy'}
                  className="object-cover object-center"
                  sizes="100vw"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#fffaf3]/95 via-[#fffaf3]/82 to-[#fffaf3]/15" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#fffaf3]/55 via-transparent to-white/10" />
              </div>
            ))}

            <div className="relative z-20 mx-auto flex h-full max-w-7xl items-center px-5 pb-20 pt-12 sm:px-8 lg:px-12">
              <div className="max-w-2xl">
                <p className="mb-5 text-[10px] font-black uppercase tracking-[0.28em] text-[#FF6A00]">
                  {slide.eyebrow} <span className="mx-2 text-zinc-300">/</span> NAKURU, KENYA
                </p>
                <h1 className="font-headline text-[clamp(2.8rem,8vw,6.2rem)] font-black uppercase leading-[0.88] tracking-[-0.06em] text-zinc-900">
                  {slide.title}
                  <br />
                  <span className="text-[#FF6A00]">{slide.accent}</span>
                </h1>
                <p className="mt-7 max-w-lg text-sm font-medium leading-7 text-zinc-600 sm:text-base">
                  {slide.description}
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href={slide.href}
                    className="inline-flex h-12 items-center rounded-md bg-[#FF6A00] px-7 text-[11px] font-black uppercase tracking-[0.14em] text-white shadow-sm shadow-orange-200 transition hover:bg-[#EA580C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6A00]"
                  >
                    {slide.action} <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                  <Link
                    href="/signup"
                    className="inline-flex h-12 items-center rounded-md border border-zinc-300 bg-white/90 px-6 text-[11px] font-black uppercase tracking-[0.12em] text-zinc-800 transition hover:border-[#FF6A00] hover:bg-white hover:text-[#C2410C]"
                  >
                    Create a Staff Account
                  </Link>
                </div>
                <p className="mt-7 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-500">
                  {branch.address} · Open Daily 6:30 AM – 11:00 PM
                </p>
              </div>
            </div>

            <div className="absolute bottom-6 left-5 right-5 z-30 mx-auto flex max-w-7xl items-center justify-between sm:left-8 sm:right-8 lg:left-12 lg:right-12">
              <div className="flex items-center gap-2" aria-label="Choose featured slide">
                {HERO_SLIDES.map((item, idx) => (
                  <button
                    key={item.eyebrow}
                    type="button"
                    aria-label={`Show slide ${idx + 1}: ${item.eyebrow}`}
                    aria-current={currentSlide === idx ? 'true' : undefined}
                    onClick={() => setCurrentSlide(idx)}
                    className={cn(
                      'h-1.5 min-w-5 rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF6A00]',
                      currentSlide === idx ? 'w-10 bg-[#FF6A00]' : 'w-5 bg-zinc-500/45 hover:bg-[#FF6A00]/70'
                    )}
                  />
                ))}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-600" aria-live="polite">
                0{currentSlide + 1} <span className="mx-1 text-zinc-300">/</span> 03
              </span>
            </div>
          </div>
        </section>

        {/* Departments Section */}
        <section id="departments" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
          <div className="mb-9 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FF6A00]">
                One destination. Three experiences.
              </p>
              <h2 className="mt-3 font-headline text-4xl font-black uppercase leading-none tracking-[-0.05em] text-zinc-900 sm:text-5xl">
                Discover <span className="text-[#FF6A00]">Urban.</span>
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-6 text-zinc-500">
                Everything for the journey and the moments in between, brought together at Urban Auto Express.
              </p>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">
              Explore our departments
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {DEPARTMENTS.map((dept) => (
              <a
                key={dept.id}
                href={dept.href}
                className="group relative min-h-[280px] overflow-hidden rounded-xl bg-[#F4F0E9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF6A00] sm:min-h-[340px]"
              >
                <Image
                  src={dept.image}
                  alt={dept.title}
                  fill
                  loading="lazy"
                  className="object-cover transition duration-700 group-hover:scale-[1.045]"
                  sizes="(max-width: 768px) 100vw, 33vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#49372B]/85 via-[#49372B]/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-7">
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-orange-200">{dept.subtitle}</p>
                  <h3 className="mt-2 text-xl font-black tracking-tight sm:text-2xl">{dept.title}</h3>
                  <p className="mt-2 max-w-sm text-xs leading-5 text-white/85">{dept.description}</p>
                  <span className="mt-4 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.16em]">
                    {dept.action} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>

        {/* Marketplace / Catalogue Preview */}
        <section id="marketplace" className="bg-[#F8F6F2]">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
            <div className="mb-12 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FF6A00]">
                  The Urban marketplace
                </p>
                <h2 className="mt-3 font-headline text-4xl font-black uppercase leading-none tracking-[-0.05em] text-zinc-900 sm:text-5xl">
                  A better way to <span className="text-[#FF6A00]">shop.</span>
                </h2>
                <p className="mt-4 max-w-lg text-sm leading-6 text-zinc-500">
                  Browse products and services available across our departments in Nakuru.
                </p>
              </div>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 border-b-2 border-[#FF6A00] pb-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-zinc-800 hover:text-[#FF6A00]"
              >
                Staff Portal <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="space-y-14">
              {sections.map((section) => (
                <div key={section.id} id={section.id}>
                  <div className="mb-6 flex items-end justify-between gap-4 border-b border-zinc-200 pb-4">
                    <div>
                      <h3 className="text-xl font-black uppercase tracking-tight text-zinc-900">{section.title}</h3>
                      <p className="mt-1 text-xs text-zinc-500">{section.description}</p>
                    </div>
                    <Link
                      href="/login"
                      className="inline-flex min-h-[36px] shrink-0 items-center text-[10px] font-black uppercase tracking-[0.14em] text-[#FF6A00] hover:text-[#C2410C]"
                    >
                      Sign in for POS
                    </Link>
                  </div>

                  {section.items.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                      {section.items.map((item) => (
                        <article
                          key={item.id}
                          className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-zinc-200/80 bg-white transition duration-300 hover:-translate-y-1 hover:border-[#FED7AA] hover:shadow-lg hover:shadow-orange-900/5"
                        >
                          <div className="relative aspect-[4/4.2] overflow-hidden bg-[#F1EFEB]">
                            <Image
                              src={item.image || '/assets/landing/logo.png'}
                              alt={item.name}
                              fill
                              loading="lazy"
                              className={cn(
                                'transition duration-700 group-hover:scale-105',
                                item.image ? 'object-cover' : 'object-contain p-10 opacity-25'
                              )}
                              sizes="(max-width: 640px) 50vw, 25vw"
                            />
                            <span className="absolute left-3 top-3 rounded-md bg-white/95 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-zinc-700 shadow-sm">
                              {item.category}
                            </span>
                          </div>
                          <div className="px-4 pt-3.5">
                            <h4 className="line-clamp-2 min-h-9 text-xs font-extrabold leading-5 text-zinc-800">
                              {item.name}
                            </h4>
                          </div>
                          <div className="mt-auto flex items-center justify-between p-4 pt-2">
                            <span className="text-sm font-black tracking-tight text-zinc-900">
                              {item.price > 0 ? fmtKES(item.price) : 'Ask at counter'}
                            </span>
                            {!item.isAvailable && (
                              <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-bold text-zinc-500">
                                Out
                              </span>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-zinc-300 bg-white/80 px-5 py-9 text-center">
                      <p className="text-sm font-semibold text-zinc-700">Catalogue preview is currently unavailable.</p>
                      <p className="mt-1 text-xs text-zinc-500">Visit us at {branch.address} or sign in to view the full list.</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Complete Experience Section */}
        <section className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 md:grid-cols-[1.05fr_0.95fr] md:items-center lg:px-12 lg:py-24">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FF6A00]">
              The complete experience
            </p>
            <h2 className="mt-3 font-headline text-4xl font-black uppercase leading-[0.98] tracking-[-0.05em] text-zinc-900 sm:text-5xl">
              Make every stop <span className="text-[#FF6A00]">worthwhile.</span>
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-zinc-500">
              From professional vehicle care to a comfortable place to relax, Urban Auto Express brings useful services and thoughtful hospitality together.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-zinc-200 pt-5">
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-zinc-800">Expert care</p>
                <p className="mt-1 text-xs leading-4 text-zinc-500">Professional services</p>
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-zinc-800">Convenience</p>
                <p className="mt-1 text-xs leading-4 text-zinc-500">Fast counter checkout</p>
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-zinc-800">Hospitality</p>
                <p className="mt-1 text-xs leading-4 text-zinc-500">A welcoming lounge</p>
              </div>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#visit"
                className="inline-flex h-12 items-center rounded-md bg-[#FF6A00] px-7 text-[10px] font-black uppercase tracking-[0.16em] text-white shadow-sm shadow-orange-200 transition hover:bg-[#EA580C]"
              >
                Plan your visit
              </a>
              <Link
                href="/login"
                className="inline-flex h-12 items-center rounded-md border border-zinc-300 bg-white px-6 text-[10px] font-black uppercase tracking-[0.14em] text-zinc-800 transition hover:border-[#FF6A00] hover:text-[#C2410C]"
              >
                Sign In
              </Link>
            </div>
          </div>

          <div className="relative min-h-[300px] overflow-hidden rounded-xl bg-[#F1EDE6] md:min-h-[430px]">
            <Image
              src="/assets/landing/hero.jpeg"
              alt="Urban Auto Express vehicle experience in Nakuru"
              fill
              loading="lazy"
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
            />
            <div className="absolute bottom-4 left-4 rounded-md border-l-[3px] border-[#FF6A00] bg-white/95 px-5 py-4 shadow-lg sm:bottom-7 sm:left-7">
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#FF6A00]">Urban Auto Express</p>
              <p className="mt-1 text-sm font-black text-zinc-900">One destination. More possibilities.</p>
            </div>
          </div>
        </section>

        {/* Warm Cream-Orange Contact Callout Strip */}
        <section className="border-y border-[#FFEDD5] bg-[#FFF9F2]">
          <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-9 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">
            <div className="flex items-center gap-4">
              <div className="h-10 w-1 bg-[#FF6A00]" aria-hidden="true" />
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#FF6A00]">Visit Urban Auto Express</p>
                <p className="mt-1 text-sm font-bold text-zinc-800">{branch.address}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-xs font-bold text-zinc-700">
              <a href={`tel:${branch.phone}`} className="inline-flex min-h-10 items-center gap-2 hover:text-[#FF6A00]">
                <Phone className="h-4 w-4 text-[#FF6A00]" /> {branch.phone}
              </a>
              <a href="mailto:info@urbanautoexpress.com" className="inline-flex min-h-10 items-center gap-2 hover:text-[#FF6A00]">
                <Mail className="h-4 w-4 text-[#FF6A00]" /> info@urbanautoexpress.com
              </a>
              <a
                href="https://wa.me/254789622622"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-2 text-[#167C45] hover:underline"
              >
                WhatsApp Us <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* Customer Reviews */}
        <section id="reviews" className="bg-white px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 max-w-xl">
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FF6A00]">Customer confidence</p>
              <h2 className="mt-3 font-headline text-3xl font-black uppercase tracking-[-0.04em] text-zinc-900 sm:text-4xl">
                Experiences from our customers.
              </h2>
              <p className="mt-3 text-sm leading-6 text-zinc-500">
                Feedback shared by visitors across our lounge, store, and car wash.
              </p>
            </div>

            {reviews.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-200 bg-[#FAF9F7] px-6 py-14 text-center">
                <Quote className="mx-auto mb-3 h-9 w-9 text-[#FED7AA]" />
                <p className="text-sm font-bold text-zinc-800">No customer reviews posted yet.</p>
                <p className="mt-1 text-xs text-zinc-500">Be the first to share your experience after your visit.</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {reviews.map((review) => (
                  <article key={review.id} className="flex flex-col justify-between rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm transition hover:border-[#FED7AA] hover:shadow-md">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex gap-0.5" aria-label={`Rated ${review.rating} out of 5`}>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={cn(
                                'h-3.5 w-3.5',
                                star <= review.rating ? 'fill-[#FF6A00] text-[#FF6A00]' : 'fill-zinc-100 text-zinc-200'
                              )}
                            />
                          ))}
                        </div>
                        <Quote className="h-4 w-4 text-[#FFEDD5]" />
                      </div>
                      <p className="text-xs font-medium leading-6 text-zinc-700">&ldquo;{review.comment}&rdquo;</p>
                    </div>
                    <div className="mt-4 flex items-center gap-2 border-t border-zinc-100 pt-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF7ED] text-xs font-bold text-[#FF6A00]">
                        {review.userName.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="truncate text-xs font-bold text-zinc-900">{review.userName}</span>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#FF6A00]" aria-label="Verified visitor" />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Visit / Location */}
        <section id="visit" className="bg-[#FAF9F7] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <div className="grid gap-8 rounded-2xl border border-[#FFEDD5] bg-white p-6 shadow-sm md:grid-cols-[1.1fr_0.9fr] md:items-center md:p-10">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FF6A00]">Find us in Nakuru</p>
                <h2 className="mt-3 font-headline text-3xl font-black uppercase tracking-[-0.04em] text-zinc-900 sm:text-4xl">
                  Visit our location.
                </h2>
                <p className="mt-3 text-sm leading-6 text-zinc-600">
                  {branch.address}. Open daily from <strong>6:30 AM to 11:00 PM</strong>.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=-0.2875484,36.1076805"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center gap-2 rounded-md bg-[#FF6A00] px-5 text-[11px] font-black uppercase tracking-[0.12em] text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C]"
                  >
                    <MapPin className="h-4 w-4" /> Get Directions
                  </a>
                  <a
                    href={`tel:${branch.phone}`}
                    className="inline-flex h-11 items-center gap-2 rounded-md border border-zinc-300 bg-white px-5 text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-800 hover:border-[#FF6A00] hover:text-[#C2410C]"
                  >
                    <Phone className="h-4 w-4 text-[#FF6A00]" /> Call {branch.phone}
                  </a>
                </div>
              </div>
              <div className="rounded-xl border border-[#FFEDD5] bg-[#FFF9F2] p-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FF6A00] text-white">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div className="space-y-1 text-sm">
                    <p className="font-bold text-zinc-900">{branch.name}</p>
                    <p className="text-zinc-600">{branch.address}</p>
                    <p className="text-xs text-zinc-500">Coordinates: -0.2875, 36.1077</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t-[3px] border-[#FF6A00] bg-[#F8F6F2] text-zinc-800">
        <div className="mx-auto max-w-7xl px-5 pb-8 pt-12 sm:px-8 lg:px-12 lg:pt-14">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1.15fr]">
            <div className="space-y-4">
              <Image
                src="/assets/landing/logo.png"
                alt="Urban Auto Express"
                width={150}
                height={42}
                loading="lazy"
                className="h-10 w-auto object-contain object-left"
              />
              <p className="max-w-sm text-sm leading-6 text-zinc-600">
                Your destination for professional vehicle care, automotive essentials and welcoming hospitality in Nakuru.
              </p>
              <div className="inline-flex items-center border-l-2 border-[#FF6A00] pl-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-zinc-700">
                Care for the journey. Comfort for the pause.
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-[10px] font-black uppercase tracking-[0.22em] text-zinc-900">Our departments</h3>
              <ul className="space-y-2 text-sm text-zinc-600">
                <li><a href="#lounge" className="inline-flex items-center gap-2 hover:text-[#FF6A00]"><Coffee className="h-4 w-4 text-[#FF6A00]" /> Executive Lounge</a></li>
                <li><a href="#store" className="inline-flex items-center gap-2 hover:text-[#FF6A00]"><ShoppingBag className="h-4 w-4 text-[#FF6A00]" /> Store & Accessories</a></li>
                <li><a href="#carwash" className="inline-flex items-center gap-2 hover:text-[#FF6A00]"><Car className="h-4 w-4 text-[#FF6A00]" /> Car Wash & Detailing</a></li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-[10px] font-black uppercase tracking-[0.22em] text-zinc-900">Account & portal</h3>
              <ul className="space-y-2 text-sm text-zinc-600">
                <li><Link href="/login" className="hover:text-[#FF6A00]">Sign In</Link></li>
                <li><Link href="/signup" className="hover:text-[#FF6A00]">Create a Staff Account</Link></li>
                <li><a href="#reviews" className="hover:text-[#FF6A00]">Customer Reviews</a></li>
                <li><a href="#visit" className="hover:text-[#FF6A00]">Visit Us</a></li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-[10px] font-black uppercase tracking-[0.22em] text-zinc-900">Visit & contact</h3>
              <ul className="space-y-2 text-sm text-zinc-600">
                <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6A00]" /> <span>{branch.address}</span></li>
                <li><a href={`tel:${branch.phone}`} className="inline-flex items-center gap-2 hover:text-[#FF6A00]"><Phone className="h-4 w-4 text-[#FF6A00]" /> {branch.phone}</a></li>
                <li><a href="mailto:info@urbanautoexpress.com" className="inline-flex items-center gap-2 hover:text-[#FF6A00]"><Mail className="h-4 w-4 text-[#FF6A00]" /> info@urbanautoexpress.com</a></li>
                <li><a href="https://urbanautoexpress.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-[#FF6A00]"><Globe className="h-4 w-4 text-[#FF6A00]" /> urbanautoexpress.com</a></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-3 border-t border-[#E5DCD1] pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] font-medium text-zinc-500">
              © {new Date().getFullYear()} Urban Auto Express. All rights reserved.
            </p>
            <p className="text-[11px] text-zinc-500">Your sign-in is protected and secure.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
