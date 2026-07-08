import { Canvas, useFrame } from '@react-three/fiber'
import {
  ContactShadows,
  Environment,
  Float,
  Html,
  MeshReflectorMaterial,
  OrbitControls,
  PresentationControls,
  Sparkles,
  useGLTF,
} from '@react-three/drei'
import {
  AnimatePresence,
  motion,
} from 'framer-motion'
import {
  ArrowRight,
  BadgeCheck,
  Bike,
  Calendar,
  CircleDollarSign,
  Eye,
  FileCheck,
  Filter,
  Fuel,
  Gauge,
  Heart,
  Home,
  MapPin,
  Menu,
  MessageCircle,
  Palette,
  Phone,
  Plus,
  Route,
  Scale,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles as SparklesIcon,
  Star,
  Store,
  Timer,
  Upload,
  X,
  Zap,
} from 'lucide-react'
import {
  startTransition,
  Component,
  Suspense,
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { Group, Object3D } from 'three'
import { brands, categories, cities, dealers, motorcycles } from './data/mockData'
import { useLocalStorage } from './hooks/useLocalStorage'
import type { Condition, Motorcycle, SellFormValues, SellerType } from './types'
import { cn } from './utils/cn'
import { formatNumber, formatTnd } from './utils/format'

type Page = 'home' | 'marketplace' | 'details' | 'sell' | 'stores' | 'favorites'

type Filters = {
  query: string
  brand: string
  model: string
  city: string
  condition: string
  sellerType: string
  minPrice: string
  maxPrice: string
  minYear: string
  engineSize: string
  mileage: string
}

const emptyFilters: Filters = {
  query: '',
  brand: '',
  model: '',
  city: '',
  condition: '',
  sellerType: '',
  minPrice: '',
  maxPrice: '',
  minYear: '',
  engineSize: '',
  mileage: '',
}

const normalizeSearch = (value: string | number) =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const motorcycleSearchIndex = (motorcycle: Motorcycle) =>
  normalizeSearch(
    [
      motorcycle.brand,
      motorcycle.model,
      motorcycle.category,
      motorcycle.city,
      motorcycle.year,
      motorcycle.mileage,
      `${motorcycle.engineSize}cc`,
      motorcycle.engineSize,
      motorcycle.condition,
      motorcycle.sellerType,
      motorcycle.fuelType,
      motorcycle.transmission,
      motorcycle.color,
      motorcycle.paperwork,
      motorcycle.sellerName,
      motorcycle.deal,
      motorcycle.description,
    ].join(' '),
  )

const initialSellForm: SellFormValues = {
  brand: 'Yamaha',
  model: '',
  year: '2024',
  price: '',
  city: 'Tunis',
  mileage: '',
  engineSize: '',
  condition: 'Used',
  sellerType: 'Private seller',
  phone: '',
  description: '',
}

const navItems: { page: Page; label: string; icon: typeof Home }[] = [
  { page: 'home', label: 'Home', icon: Home },
  { page: 'marketplace', label: 'Marketplace', icon: ShoppingBag },
  { page: 'sell', label: 'Sell', icon: Plus },
  { page: 'stores', label: 'Stores', icon: Store },
  { page: 'favorites', label: 'Favorites', icon: Heart },
]

const pageVariants = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
}

const MODEL_PATHS = {
  motorcycle: '/models/motorcycle.glb',
}

const ENGINE_VIDEO_PATH = '/vid/engine.mp4'

function useIsSmallScreen() {
  const [isSmall, setIsSmall] = useState(() => window.matchMedia('(max-width: 640px)').matches)

  useEffect(() => {
    const media = window.matchMedia('(max-width: 640px)')
    const update = () => setIsSmall(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  return isSmall
}

class ModelErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; fallback: ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}

function ModelAsset({
  path,
  scale,
  position,
  rotation,
}: {
  path: string
  scale: number | [number, number, number]
  position?: [number, number, number]
  rotation?: [number, number, number]
}) {
  const { scene } = useGLTF(path)
  const model = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((child: Object3D & { castShadow?: boolean; receiveShadow?: boolean }) => {
      child.castShadow = true
      child.receiveShadow = true
    })
    return clone
  }, [scene])

  return <primitive object={model} scale={scale} position={position} rotation={rotation} />
}

function ModelLoader() {
  return (
    <Html center>
      <div className="rounded-[8px] border border-white/10 bg-black/55 px-4 py-3 text-sm font-black text-cyan-100 shadow-2xl backdrop-blur">
        Loading showroom model
      </div>
    </Html>
  )
}

function App() {
  const [page, setPage] = useState<Page>('home')
  const [selectedId, setSelectedId] = useState(motorcycles[0].id)
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [sort, setSort] = useState('newest')
  const [favorites, setFavorites] = useLocalStorage<string[]>('leksiba:favorites', [])
  const [recent, setRecent] = useLocalStorage<string[]>('leksiba:recent', [])
  const [customListings, setCustomListings] = useLocalStorage<Motorcycle[]>(
    'leksiba:listings',
    [],
  )
  const [compareIds, setCompareIds] = useState<string[]>([])
  const [mobileOpen, setMobileOpen] = useState(false)

  const allMotorcycles = useMemo(
    () => [...customListings, ...motorcycles],
    [customListings],
  )

  const selectedMotorcycle = useMemo(
    () => allMotorcycles.find((motorcycle) => motorcycle.id === selectedId) ?? allMotorcycles[0],
    [allMotorcycles, selectedId],
  )

  const favoriteMotorcycles = useMemo(
    () => allMotorcycles.filter((motorcycle) => favorites.includes(motorcycle.id)),
    [allMotorcycles, favorites],
  )

  const recentlyViewed = useMemo(
    () =>
      recent
        .map((id) => allMotorcycles.find((motorcycle) => motorcycle.id === id))
        .filter((motorcycle): motorcycle is Motorcycle => Boolean(motorcycle))
        .slice(0, 4),
    [allMotorcycles, recent],
  )

  const navigate = useCallback((target: Page, id?: string) => {
    const sameDestination = page === target && (!id || id === selectedId)

    setMobileOpen(false)

    if (sameDestination) {
      if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    window.scrollTo({ top: 0, behavior: 'auto' })

    startTransition(() => {
      if (id) {
        setSelectedId(id)
        setRecent((current) => [id, ...current.filter((item) => item !== id)].slice(0, 8))
      }
      setPage(target)
    })
  }, [page, selectedId, setRecent])

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }, [setFavorites])

  const toggleCompare = useCallback((id: string) => {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id)
      return [...current, id].slice(-2)
    })
  }, [])

  const toggleMobileMenu = useCallback(() => {
    setMobileOpen((open) => !open)
  }, [])

  const resetFilters = useCallback(() => {
    setFilters(emptyFilters)
  }, [])

  const navigateMarketplace = useCallback(() => {
    navigate('marketplace')
  }, [navigate])

  const compareMotorcycles = useMemo(
    () =>
      compareIds
        .map((id) => allMotorcycles.find((motorcycle) => motorcycle.id === id))
        .filter((motorcycle): motorcycle is Motorcycle => Boolean(motorcycle)),
    [allMotorcycles, compareIds],
  )

  const pageKey = page === 'details' ? `${page}:${selectedMotorcycle.id}` : page

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#05070d] text-white">
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(circle_at_10%_10%,rgba(14,165,255,0.18),transparent_28%),radial-gradient(circle_at_78%_16%,rgba(255,61,46,0.16),transparent_26%),linear-gradient(135deg,#05070d_0%,#090d16_48%,#05070d_100%)]" />
      <div className="noise fixed inset-0 -z-10 opacity-[0.08]" />
      <Navbar
        activePage={page}
        mobileOpen={mobileOpen}
        onNavigate={navigate}
        onToggleMobile={toggleMobileMenu}
      />

      <AnimatePresence mode="popLayout" initial={false}>
        <motion.main
          key={pageKey}
          variants={pageVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          {page === 'home' && (
            <HomePage
              allMotorcycles={allMotorcycles}
              filters={filters}
              favorites={favorites}
              onFilterChange={setFilters}
              onNavigate={navigate}
              onToggleFavorite={toggleFavorite}
              onToggleCompare={toggleCompare}
              compareIds={compareIds}
            />
          )}
          {page === 'marketplace' && (
            <MarketplacePage
              allMotorcycles={allMotorcycles}
              filters={filters}
              sort={sort}
              favorites={favorites}
              compareIds={compareIds}
              onFilterChange={setFilters}
              onResetFilters={resetFilters}
              onSortChange={setSort}
              onNavigate={navigate}
              onToggleFavorite={toggleFavorite}
              onToggleCompare={toggleCompare}
            />
          )}
          {page === 'details' && (
            <DetailsPage
              motorcycle={selectedMotorcycle}
              allMotorcycles={allMotorcycles}
              favorites={favorites}
              recentlyViewed={recentlyViewed}
              onNavigate={navigate}
              onToggleFavorite={toggleFavorite}
              onToggleCompare={toggleCompare}
              compareIds={compareIds}
            />
          )}
          {page === 'sell' && (
            <SellPage onAddListing={(listing) => setCustomListings((items) => [listing, ...items])} />
          )}
          {page === 'stores' && <StoresPage />}
          {page === 'favorites' && (
            <FavoritesPage
              favorites={favoriteMotorcycles}
              onNavigate={navigate}
              onToggleFavorite={toggleFavorite}
              onToggleCompare={toggleCompare}
              compareIds={compareIds}
            />
          )}
        </motion.main>
      </AnimatePresence>

      <CompareTray motorcycles={compareMotorcycles} onClear={() => setCompareIds([])} />
      <MobileQuickSearch onNavigate={navigateMarketplace} />
      <Footer onNavigate={navigate} />
    </div>
  )
}

function Navbar({
  activePage,
  mobileOpen,
  onNavigate,
  onToggleMobile,
}: {
  activePage: Page
  mobileOpen: boolean
  onNavigate: (page: Page) => void
  onToggleMobile: () => void
}) {
  return (
    <motion.header
      className="sticky top-0 z-50 border-b border-white/10 bg-[#05070d]/78 backdrop-blur-2xl"
      initial={{ y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <button
          className="group flex items-center gap-3"
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="Open Leksiba home"
        >
          <span className="grid size-11 place-items-center rounded-[8px] border border-cyan-300/30 bg-cyan-300/10 shadow-[0_0_28px_rgba(14,165,255,0.28)]">
            <Bike className="size-6 text-cyan-200" />
          </span>
          <span className="text-left">
            <span className="block text-xl font-black tracking-[0.18em] text-white">LEKSIBA</span>
            <span className="block text-[11px] font-medium uppercase tracking-[0.22em] text-cyan-200/70">
              Smart Moto Market
            </span>
          </span>
        </button>

        <div className="hidden items-center gap-1 rounded-[8px] border border-white/10 bg-white/[0.04] p-1 lg:flex">
          {navItems.map((item) => (
            <NavButton
              key={item.page}
              item={item}
              active={activePage === item.page}
              onNavigate={onNavigate}
            />
          ))}
        </div>

        <div className="hidden items-center gap-3 lg:flex">
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="icon-button"
            aria-label="Search marketplace"
          >
            <Search className="size-5" />
          </button>
          <button type="button" onClick={() => onNavigate('sell')} className="primary-button">
            <Plus className="size-5" />
            Sell Your Bike
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleMobile}
          className="icon-button lg:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </nav>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="border-t border-white/10 bg-[#070a12]/96 px-4 py-4 lg:hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
          >
            <div className="grid gap-2">
              {navItems.map((item) => (
                <NavButton
                  key={item.page}
                  item={item}
                  active={activePage === item.page}
                  onNavigate={onNavigate}
                  mobile
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  )
}

function NavButton({
  item,
  active,
  onNavigate,
  mobile,
}: {
  item: { page: Page; label: string; icon: typeof Home }
  active: boolean
  onNavigate: (page: Page) => void
  mobile?: boolean
}) {
  const Icon = item.icon

  return (
    <button
      type="button"
      onClick={() => onNavigate(item.page)}
      className={cn(
        'inline-flex items-center gap-2 rounded-[8px] px-4 py-2 text-sm font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white',
        active && 'bg-cyan-300/14 text-cyan-100 shadow-[inset_0_0_0_1px_rgba(103,232,249,0.16)]',
        mobile && 'justify-start py-3',
      )}
    >
      <Icon className="size-4" />
      {item.label}
    </button>
  )
}

function HomePage({
  allMotorcycles,
  filters,
  favorites,
  compareIds,
  onFilterChange,
  onNavigate,
  onToggleFavorite,
  onToggleCompare,
}: {
  allMotorcycles: Motorcycle[]
  filters: Filters
  favorites: string[]
  compareIds: string[]
  onFilterChange: (filters: Filters) => void
  onNavigate: (page: Page, id?: string) => void
  onToggleFavorite: (id: string) => void
  onToggleCompare: (id: string) => void
}) {
  const featured = allMotorcycles.slice(0, 6)
  const recommended = allMotorcycles
    .filter((motorcycle) => motorcycle.deal !== 'High price')
    .slice(2, 6)

  return (
    <>
      <section className="relative mx-auto grid min-h-[calc(100svh-76px)] max-w-7xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:px-8">
        <div className="relative z-10">
          <motion.div
            className="mb-6 inline-flex items-center gap-2 rounded-[8px] border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-sm font-semibold text-cyan-100"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <SparklesIcon className="size-4" />
            Tunisia's Smart Motorcycle Marketplace
          </motion.div>
          <motion.h1
            className="max-w-4xl text-5xl font-black leading-[0.95] tracking-normal text-white sm:text-6xl lg:text-7xl"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
          >
            Buy & Sell Motorcycles in Tunisia
          </motion.h1>
          <motion.p
            className="mt-6 max-w-2xl text-lg leading-8 text-slate-300 sm:text-xl"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 }}
          >
            Find your next ride from trusted stores or private sellers. Compare prices,
            explore models, and sell your motorcycle faster.
          </motion.p>
          <motion.div
            className="mt-8 flex flex-col gap-3 sm:flex-row"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
          >
            <button type="button" onClick={() => onNavigate('marketplace')} className="primary-button">
              <Search className="size-5" />
              Explore Motorcycles
            </button>
            <button type="button" onClick={() => onNavigate('sell')} className="secondary-button">
              <Plus className="size-5" />
              Sell Your Bike
            </button>
          </motion.div>

          <SearchPanel
            filters={filters}
            onFilterChange={onFilterChange}
            onSearch={() => onNavigate('marketplace')}
          />
        </div>

        <HeroScene />
      </section>

      <StatsSection />
      <FeaturedSection
        title="Featured Motorcycles"
        subtitle="Premium listings from stores and private riders across Tunisia."
        motorcycles={featured}
        favorites={favorites}
        compareIds={compareIds}
        onNavigate={onNavigate}
        onToggleFavorite={onToggleFavorite}
        onToggleCompare={onToggleCompare}
      />
      <WhySection />
      <PerformanceModelSection />
      <CategoriesSection onNavigate={() => onNavigate('marketplace')} />
      <SpeedTunnelSection onNavigate={() => onNavigate('marketplace')} />
      <SellMomentumSection onNavigate={() => onNavigate('sell')} />
      <DealersPreview onNavigate={onNavigate} />
      <FeaturedSection
        title="Recommended for you"
        subtitle="AI-style picks based on value, trust score, and market fit."
        motorcycles={recommended}
        favorites={favorites}
        compareIds={compareIds}
        onNavigate={onNavigate}
        onToggleFavorite={onToggleFavorite}
        onToggleCompare={onToggleCompare}
      />
    </>
  )
}

function SearchPanel({
  filters,
  onFilterChange,
  onSearch,
}: {
  filters: Filters
  onFilterChange: (filters: Filters) => void
  onSearch: () => void
}) {
  const update = (key: keyof Filters, value: string) => onFilterChange({ ...filters, [key]: value })

  return (
    <motion.div
      className="mt-9 rounded-[8px] border border-white/10 bg-white/[0.06] p-3 shadow-2xl shadow-cyan-950/20 backdrop-blur-2xl"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.32 }}
    >
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_1fr_auto]">
        <SelectField label="Brand" value={filters.brand} onChange={(value) => update('brand', value)}>
          <option value="">All brands</option>
          {brands.map((brand) => (
            <option key={brand}>{brand}</option>
          ))}
        </SelectField>
        <InputField
          label="Deep search"
          value={filters.query}
          placeholder="MT-07, 125cc, ABS, dealer..."
          onChange={(value) => update('query', value)}
        />
        <InputField
          label="Max price"
          value={filters.maxPrice}
          placeholder="35,000"
          onChange={(value) => update('maxPrice', value)}
        />
        <SelectField label="City" value={filters.city} onChange={(value) => update('city', value)}>
          <option value="">All cities</option>
          {cities.map((city) => (
            <option key={city}>{city}</option>
          ))}
        </SelectField>
        <SelectField
          label="Condition"
          value={filters.condition}
          onChange={(value) => update('condition', value)}
        >
          <option value="">Any</option>
          <option>New</option>
          <option>Used</option>
        </SelectField>
        <button type="button" onClick={onSearch} className="primary-button h-full justify-center">
          <Search className="size-5" />
        </button>
      </div>
    </motion.div>
  )
}

function HeroScene() {
  const isSmall = useIsSmallScreen()

  return (
    <motion.div
      className="premium-panel relative min-h-[440px] overflow-hidden rounded-[8px] shadow-[0_30px_140px_rgba(14,165,255,0.22)] lg:min-h-[650px]"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.7, delay: 0.16 }}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_28%,rgba(14,165,255,0.22),transparent_32%),linear-gradient(180deg,rgba(255,255,255,0.06),rgba(0,0,0,0.32))]" />
      <div className="absolute inset-x-6 top-6 z-10 flex items-center justify-between rounded-[8px] border border-white/10 bg-black/35 px-4 py-3 backdrop-blur-xl">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-cyan-200/80">Showroom intelligence</p>
          <p className="text-lg font-black text-white">Live demand index +18%</p>
        </div>
        <Zap className="size-6 text-orange-300" />
      </div>
      {isSmall ? (
        <div className="absolute inset-0">
          <img src={motorcycles[0].image} alt="" className="size-full object-cover opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#05070d] via-[#05070d]/35 to-transparent" />
        </div>
      ) : (
        <Canvas className="!absolute inset-0" shadows camera={{ position: [0, 1.25, 5.8], fov: 40 }} dpr={[1, 1.6]}>
          <Suspense fallback={<ModelLoader />}>
            <ModelErrorBoundary fallback={<ShowroomFallback />}>
              <ShowroomMotorcycle />
            </ModelErrorBoundary>
            <Sparkles count={72} speed={0.28} size={1.6} color="#7dd3fc" scale={[8, 4, 4]} />
          </Suspense>
        </Canvas>
      )}
      <div className="pointer-events-none absolute inset-x-8 bottom-8 grid grid-cols-3 gap-3">
        {['Verified stock', 'AI price read', 'Instant compare'].map((label) => (
          <div key={label} className="rounded-[8px] border border-white/10 bg-black/35 p-3 backdrop-blur-xl">
            <p className="text-xs font-semibold text-slate-400">{label}</p>
            <div className="mt-2 h-1 rounded-full bg-cyan-300/70 shadow-[0_0_18px_rgba(103,232,249,0.65)]" />
          </div>
        ))}
      </div>
    </motion.div>
  )
}

function ShowroomMotorcycle() {
  const group = useRef<Group>(null)

  useFrame((state) => {
    if (!group.current) return
    group.current.rotation.y = state.clock.elapsedTime * 0.16 + state.pointer.x * 0.18
    state.camera.position.x += (state.pointer.x * 0.5 - state.camera.position.x) * 0.025
    state.camera.position.y += (1.25 + state.pointer.y * 0.2 - state.camera.position.y) * 0.025
    state.camera.lookAt(0, 0.15, 0)
  })

  return (
    <>
      <color attach="background" args={['#05070d']} />
      <Environment preset="night" />
      <ambientLight intensity={0.35} />
      <spotLight position={[0, 5.5, 3.8]} angle={0.46} penumbra={0.78} intensity={9.5} color="#e0f2fe" castShadow />
      <pointLight position={[-4.2, 1.4, 2.4]} intensity={7} color="#38bdf8" />
      <pointLight position={[4.2, 1.1, 2.1]} intensity={6} color="#ff3d2e" />
      <mesh position={[0, -1.25, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[10, 10]} />
        <MeshReflectorMaterial
          blur={[420, 120]}
          color="#050914"
          metalness={0.72}
          mirror={0.35}
          mixBlur={1.4}
          mixStrength={4}
          resolution={768}
          roughness={0.38}
        />
      </mesh>
      <group ref={group}>
        <Float speed={1.35} rotationIntensity={0.04} floatIntensity={0.18}>
          <ModelAsset path={MODEL_PATHS.motorcycle} scale={1.42} position={[0, -1.05, 0]} rotation={[0, Math.PI, 0]} />
        </Float>
      </group>
      <ContactShadows position={[0, -1.2, 0]} opacity={0.45} scale={8} blur={2.8} far={4} />
    </>
  )
}

function ShowroomFallback() {
  return (
    <Html center>
      <div className="w-72 overflow-hidden rounded-[8px] border border-white/10 bg-black/50 shadow-2xl backdrop-blur">
        <img src={motorcycles[0].image} alt="" className="h-44 w-full object-cover" />
        <p className="p-3 text-sm font-black text-white">Showroom preview</p>
      </div>
    </Html>
  )
}

function DetailsPreviewModel({ accent }: { accent: string }) {
  const group = useRef<Group>(null)

  useFrame((state) => {
    if (!group.current) return
    group.current.rotation.y = state.clock.elapsedTime * 0.18
  })

  return (
    <>
      <Environment preset="studio" />
      <ambientLight intensity={0.36} />
      <spotLight position={[2.2, 3.6, 3]} angle={0.48} penumbra={0.76} intensity={7} color="#e0f2fe" castShadow />
      <pointLight position={[-2.7, 1, 2]} intensity={4.8} color={accent} />
      <PresentationControls global polar={[-0.22, 0.22]} azimuth={[-0.6, 0.6]}>
        <group ref={group}>
          <ModelAsset path={MODEL_PATHS.motorcycle} scale={0.92} position={[0, -0.95, 0]} rotation={[0, Math.PI, 0]} />
        </group>
      </PresentationControls>
      <OrbitControls enablePan={false} maxDistance={6} minDistance={3.2} />
      <ContactShadows position={[0, -1.2, 0]} opacity={0.32} scale={5} blur={2.2} />
    </>
  )
}
function StatsSection() {
  const stats = [
    ['2,500+', 'listings'],
    ['120+', 'trusted stores'],
    ['24', 'cities covered'],
    ['15k+', 'riders'],
  ]

  return (
    <section className="border-y border-white/10 bg-white/[0.03]">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-px px-4 py-4 sm:px-6 lg:grid-cols-4 lg:px-8">
        {stats.map(([value, label], index) => (
          <motion.div
            key={label}
            className="rounded-[8px] border border-white/10 bg-black/20 p-5 text-center backdrop-blur"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ delay: index * 0.06 }}
          >
            <p className="text-3xl font-black text-white sm:text-4xl">{value}</p>
            <p className="mt-1 text-sm uppercase tracking-[0.18em] text-slate-400">{label}</p>
          </motion.div>
        ))}
      </div>
    </section>
  )
}

function FeaturedSection({
  title,
  subtitle,
  motorcycles: items,
  favorites,
  compareIds,
  onNavigate,
  onToggleFavorite,
  onToggleCompare,
}: {
  title: string
  subtitle: string
  motorcycles: Motorcycle[]
  favorites: string[]
  compareIds: string[]
  onNavigate: (page: Page, id?: string) => void
  onToggleFavorite: (id: string) => void
  onToggleCompare: (id: string) => void
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeader title={title} subtitle={subtitle} />
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((motorcycle, index) => (
          <MotorcycleCard
            key={motorcycle.id}
            motorcycle={motorcycle}
            favorite={favorites.includes(motorcycle.id)}
            comparing={compareIds.includes(motorcycle.id)}
            index={index}
            onView={() => onNavigate('details', motorcycle.id)}
            onFavorite={() => onToggleFavorite(motorcycle.id)}
            onCompare={() => onToggleCompare(motorcycle.id)}
          />
        ))}
      </div>
    </section>
  )
}

function SectionHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <motion.div
      className="flex flex-col justify-between gap-4 md:flex-row md:items-end"
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
    >
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.24em] text-cyan-200/75">Leksiba</p>
        <h2 className="mt-2 text-3xl font-black text-white sm:text-4xl">{title}</h2>
      </div>
      <p className="max-w-xl text-slate-400">{subtitle}</p>
    </motion.div>
  )
}

function MotorcycleCard({
  motorcycle,
  favorite,
  comparing,
  index,
  onView,
  onFavorite,
  onCompare,
}: {
  motorcycle: Motorcycle
  favorite: boolean
  comparing: boolean
  index: number
  onView: () => void
  onFavorite: () => void
  onCompare: () => void
}) {
  return (
    <motion.article
      className="group overflow-hidden rounded-[8px] border border-white/10 bg-[#090d14]/78 shadow-[0_22px_70px_rgba(0,0,0,0.34)] backdrop-blur-2xl transition hover:-translate-y-1 hover:border-cyan-300/35 hover:bg-[#0d1420]"
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ delay: index * 0.04 }}
      whileHover={{ rotateX: 0.4, rotateY: -0.8 }}
    >
      <MotoPoster motorcycle={motorcycle} />
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="mb-1 text-xs font-black uppercase tracking-[0.2em] text-cyan-200/70">{motorcycle.category}</p>
            <h3 className="text-xl font-black text-white sm:text-2xl">
              {motorcycle.brand} {motorcycle.model}
            </h3>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-400">
              <MapPin className="size-4 text-cyan-200" />
              {motorcycle.city}
            </p>
          </div>
          <button
            type="button"
            onClick={onFavorite}
            className={cn('icon-button shrink-0', favorite && 'border-red-300/40 bg-red-400/15 text-red-200')}
            aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <motion.span animate={{ scale: favorite ? [1, 1.24, 1] : 1 }} transition={{ duration: 0.28 }}>
              <Heart className={cn('size-5', favorite && 'fill-current')} />
            </motion.span>
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge tone="cyan">{motorcycle.condition}</Badge>
          <Badge tone={motorcycle.sellerType === 'Store' ? 'blue' : 'orange'}>{motorcycle.sellerType}</Badge>
          <Badge tone={motorcycle.deal === 'Good deal' ? 'green' : motorcycle.deal === 'High price' ? 'red' : 'slate'}>
            {motorcycle.deal}
          </Badge>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2 text-sm">
          <SpecMini icon={Calendar} label={String(motorcycle.year)} />
          <SpecMini icon={Gauge} label={`${formatNumber(motorcycle.mileage)} km`} />
          <SpecMini icon={Route} label={`${motorcycle.engineSize} cc`} />
        </div>
        <div className="mt-5 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Asking price</p>
            <p className="text-2xl font-black text-white">{formatTnd(motorcycle.price)}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCompare}
              className={cn('icon-button', comparing && 'border-cyan-300/40 bg-cyan-300/15 text-cyan-100')}
              aria-label="Compare motorcycle"
            >
              <Scale className="size-5" />
            </button>
            <button type="button" onClick={onView} className="secondary-button px-3">
              <Eye className="size-5" />
              View
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  )
}

function MotoPoster({ motorcycle, large = false }: { motorcycle: Motorcycle; large?: boolean }) {
  const image = motorcycle.image || motorcycles[0].image
  const credit = motorcycle.imageCredit || 'Leksiba showroom preview'

  return (
    <div
      className={cn('moto-photo relative overflow-hidden', large ? 'min-h-[460px]' : 'min-h-[245px]')}
      style={{ '--accent': motorcycle.accent } as CSSProperties}
      role="img"
      aria-label={`${motorcycle.brand} ${motorcycle.model}`}
    >
      <img
        src={image}
        alt={`${motorcycle.brand} ${motorcycle.model}`}
        className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-105"
        loading={large ? 'eager' : 'lazy'}
        onError={(event) => {
          event.currentTarget.style.opacity = '0'
        }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(2,6,23,0.04),rgba(2,6,23,0.72))]" />
      <div className="absolute inset-x-6 bottom-8 h-px rounded-full bg-cyan-200/80 shadow-[0_0_32px_rgba(103,232,249,0.85)]" />
      <div className="absolute left-4 top-4 rounded-[8px] border border-white/10 bg-black/45 px-3 py-2 text-xs font-bold uppercase tracking-[0.18em] text-white backdrop-blur">
        {motorcycle.category}
      </div>
      <div className="absolute bottom-4 left-4 max-w-[72%] rounded-[8px] border border-white/10 bg-black/45 px-3 py-2 text-xs font-semibold text-slate-200 backdrop-blur">
        {credit}
      </div>
      <div className="absolute bottom-4 right-4 rounded-[8px] border border-white/10 bg-black/45 px-3 py-2 text-sm font-black text-white backdrop-blur">
        {motorcycle.brand}
      </div>
    </div>
  )
}

function SpecMini({ icon: Icon, label }: { icon: typeof Gauge; label: string }) {
  return (
    <div className="rounded-[8px] border border-white/10 bg-black/20 p-2 text-center text-slate-300">
      <Icon className="mx-auto mb-1 size-4 text-cyan-200" />
      <span className="block truncate">{label}</span>
    </div>
  )
}

function Badge({ children, tone }: { children: string; tone: 'cyan' | 'blue' | 'orange' | 'green' | 'red' | 'slate' }) {
  const tones = {
    cyan: 'border-cyan-300/25 bg-cyan-300/10 text-cyan-100',
    blue: 'border-blue-300/25 bg-blue-300/10 text-blue-100',
    orange: 'border-orange-300/25 bg-orange-300/10 text-orange-100',
    green: 'border-emerald-300/25 bg-emerald-300/10 text-emerald-100',
    red: 'border-red-300/25 bg-red-300/10 text-red-100',
    slate: 'border-slate-300/20 bg-slate-300/10 text-slate-200',
  }

  return (
    <span className={cn('rounded-[8px] border px-2.5 py-1 text-xs font-bold', tones[tone])}>
      {children}
    </span>
  )
}

function WhySection() {
  const items = [
    {
      icon: ShieldCheck,
      title: 'Trusted by design',
      text: 'Store verification, seller signals, paperwork labels, and safety tips built into the flow.',
    },
    {
      icon: CircleDollarSign,
      title: 'Smart price clarity',
      text: 'Deal badges help riders understand whether a listing looks strong, fair, or premium.',
    },
    {
      icon: Scale,
      title: 'Compare quickly',
      text: 'Shortlist two bikes and compare essentials before contacting the seller.',
    },
  ]

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeader
        title="Why Leksiba?"
        subtitle="A marketplace experience tuned for Tunisia's real motorcycle buying journey."
      />
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {items.map((item, index) => {
          const Icon = item.icon
          return (
            <motion.div
              key={item.title}
              className="rounded-[8px] border border-white/10 bg-white/[0.055] p-6 backdrop-blur-2xl"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.08 }}
            >
              <Icon className="size-9 text-cyan-200" />
              <h3 className="mt-5 text-xl font-black text-white">{item.title}</h3>
              <p className="mt-3 leading-7 text-slate-400">{item.text}</p>
            </motion.div>
          )
        })}
      </div>
    </section>
  )
}

function EngineVideoPanel({
  eyebrow,
  title,
  caption,
  compact = false,
}: {
  eyebrow: string
  title: string
  caption: string
  compact?: boolean
}) {
  return (
    <motion.div
      className={cn(
        'premium-panel group relative overflow-hidden rounded-[8px] border border-white/10 shadow-[0_28px_120px_rgba(14,165,255,0.16)]',
        compact ? 'min-h-[340px]' : 'min-h-[400px] md:min-h-[520px]',
      )}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.28 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
    >
      <video
        className="absolute inset-0 size-full object-cover opacity-70 transition duration-700 group-hover:scale-[1.025] group-hover:opacity-85"
        src={ENGINE_VIDEO_PATH}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
      >
        Engine video preview
      </video>
      <div className="absolute inset-0 bg-gradient-to-br from-[#020409]/92 via-[#020409]/28 to-[#020409]/74" />
      <div className="speed-lines pointer-events-none absolute inset-0 opacity-20" />
      <div className="pointer-events-none absolute -left-20 top-12 size-72 rounded-full bg-cyan-400/18 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-8 size-72 rounded-full bg-orange-500/14 blur-3xl" />

      <div className="relative z-10 flex min-h-[inherit] flex-col justify-between p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-[8px] border border-cyan-300/25 bg-cyan-300/10 px-3 py-2 text-xs font-black uppercase tracking-[0.18em] text-cyan-100 backdrop-blur">
            {eyebrow}
          </span>
          <span className="rounded-[8px] border border-orange-300/20 bg-orange-400/10 px-3 py-2 text-xs font-black uppercase tracking-[0.18em] text-orange-100 backdrop-blur">
            MP4
          </span>
        </div>

        <div>
          <h3 className="max-w-md text-3xl font-black leading-tight text-white sm:text-4xl">{title}</h3>
          <p className="mt-3 max-w-lg leading-7 text-slate-300">{caption}</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {['Video proof', 'No 3D load', 'Faster UI'].map((item) => (
              <div key={item} className="rounded-[8px] border border-white/10 bg-black/38 px-3 py-2 text-sm font-black text-white backdrop-blur-xl">
                {item}
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

function PerformanceModelSection() {
  const specBadges = [
    ['Engine', '689 cc'],
    ['Mileage', '7,800 km'],
    ['Condition', 'Verified used'],
    ['Price', '32,500 TND'],
    ['Seller trust', '96%'],
  ]

  return (
    <section className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
      <EngineVideoPanel
        eyebrow="Engine signal"
        title="Real mechanical detail"
        caption="Engine video from the local Leksiba media library."
      />
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.24em] text-cyan-200/80">Performance showroom</p>
        <h2 className="mt-3 text-3xl font-black text-white sm:text-5xl">Performance you can feel before the ride</h2>
        <p className="mt-4 leading-8 text-slate-400">
          Compare the high-signal details around each motorcycle with a premium visual stage,
          seller trust, price confidence, and specification clarity.
        </p>
        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          {specBadges.map(([label, value]) => (
            <div key={label} className="rounded-[8px] border border-white/10 bg-white/[0.055] p-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-500">{label}</p>
              <p className="mt-1 text-lg font-black text-white">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function SpeedTunnelSection({ onNavigate }: { onNavigate: () => void }) {
  return (
    <section className="relative overflow-hidden bg-[#030509] py-20">
      <div className="speed-lines absolute inset-0 opacity-70" />
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:px-8">
        <div className="relative z-10">
          <p className="text-sm font-bold uppercase tracking-[0.24em] text-cyan-200/80">Speed tunnel</p>
          <h2 className="mt-3 text-4xl font-black text-white sm:text-5xl">Find your next ride faster.</h2>
          <p className="mt-4 max-w-xl leading-8 text-slate-400">
            Filters, deal badges, favorites, recently viewed bikes, and compare tools are built
            to shorten the search from days to minutes.
          </p>
          <button type="button" onClick={onNavigate} className="primary-button mt-7">
            <Search className="size-5" />
            Browse tuned listings
          </button>
        </div>
        <div className="relative z-10 grid gap-4 md:grid-cols-2">
          {motorcycles.slice(0, 4).map((motorcycle, index) => (
            <motion.div
              key={motorcycle.id}
              className="rounded-[8px] border border-white/10 bg-white/[0.075] p-3 shadow-2xl shadow-black/30 backdrop-blur-2xl"
              initial={{ opacity: 0, x: 40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.08 }}
            >
              <div className="flex items-center gap-3">
                <img src={motorcycle.image} alt="" className="h-20 w-24 rounded-[8px] object-cover" loading="lazy" />
                <div>
                  <p className="font-black text-white">{motorcycle.brand} {motorcycle.model}</p>
                  <p className="mt-1 text-sm text-cyan-200">{formatTnd(motorcycle.price)}</p>
                  <p className="mt-1 text-xs text-slate-500">{motorcycle.city} - {motorcycle.deal}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

function SellMomentumSection({ onNavigate }: { onNavigate: () => void }) {
  return (
    <section className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_0.85fr] lg:px-8">
      <div className="premium-panel overflow-hidden rounded-[8px] p-8 sm:p-10">
        <p className="text-sm font-bold uppercase tracking-[0.24em] text-orange-200/80">Seller cockpit</p>
        <h2 className="mt-3 text-3xl font-black text-white sm:text-5xl">Sell your motorcycle in minutes.</h2>
        <p className="mt-4 max-w-2xl leading-8 text-slate-400">
          Build a clean listing with photos, specs, price, city, phone number, and a live card preview
          that already looks ready for buyers.
        </p>
        <button type="button" onClick={onNavigate} className="primary-button mt-7">
          <Plus className="size-5" />
          Start listing
        </button>
      </div>
      <EngineVideoPanel
        eyebrow="Listing confidence"
        title="Show serious buyers the details"
        caption="Use video-led presentation for future inspection workflows."
        compact
      />
    </section>
  )
}

function CategoriesSection({ onNavigate }: { onNavigate: () => void }) {
  return (
    <section className="bg-white/[0.03] py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader title="Browse by category" subtitle="From city scooters to long-distance tourers." />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category, index) => (
            <motion.button
              key={category}
              type="button"
              onClick={onNavigate}
              className="group rounded-[8px] border border-white/10 bg-black/20 p-5 text-left transition hover:border-cyan-300/35 hover:bg-cyan-300/10"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.04 }}
            >
              <Bike className="size-8 text-orange-300 transition group-hover:scale-110" />
              <h3 className="mt-4 text-xl font-black text-white">{category}</h3>
              <p className="mt-2 text-sm text-slate-400">Explore curated listings and smart deal signals.</p>
            </motion.button>
          ))}
        </div>
      </div>
    </section>
  )
}

function DealersPreview({ onNavigate }: { onNavigate: (page: Page) => void }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeader title="Trusted stores" subtitle="Official dealers and high-signal stores with animated trust scores." />
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {dealers.slice(0, 3).map((dealer) => (
          <DealerCard key={dealer.id} dealer={dealer} />
        ))}
      </div>
      <button type="button" onClick={() => onNavigate('stores')} className="secondary-button mx-auto mt-8">
        <Store className="size-5" />
        View all stores
      </button>
    </section>
  )
}

function MarketplacePage({
  allMotorcycles,
  filters,
  sort,
  favorites,
  compareIds,
  onFilterChange,
  onResetFilters,
  onSortChange,
  onNavigate,
  onToggleFavorite,
  onToggleCompare,
}: {
  allMotorcycles: Motorcycle[]
  filters: Filters
  sort: string
  favorites: string[]
  compareIds: string[]
  onFilterChange: (filters: Filters) => void
  onResetFilters: () => void
  onSortChange: (sort: string) => void
  onNavigate: (page: Page, id?: string) => void
  onToggleFavorite: (id: string) => void
  onToggleCompare: (id: string) => void
}) {
  const [filtersOpen, setFiltersOpen] = useState(true)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(() => setLoading(false), 420)
    return () => window.clearTimeout(timer)
  }, [filters, sort])

  const filtered = useMemo(() => {
    const minPrice = Number(filters.minPrice) || 0
    const maxPrice = Number(filters.maxPrice) || Number.MAX_SAFE_INTEGER
    const minYear = Number(filters.minYear) || 0
    const engineSize = Number(filters.engineSize) || 0
    const mileage = Number(filters.mileage) || Number.MAX_SAFE_INTEGER
    const queryTokens = normalizeSearch(filters.query).split(' ').filter(Boolean)
    const model = normalizeSearch(filters.model)

    return allMotorcycles
      .filter((motorcycle) => {
        const searchable = motorcycleSearchIndex(motorcycle)
        return (
          (!queryTokens.length || queryTokens.every((token) => searchable.includes(token))) &&
          (!filters.brand || motorcycle.brand === filters.brand) &&
          (!model || normalizeSearch(motorcycle.model).includes(model)) &&
          (!filters.city || motorcycle.city === filters.city) &&
          (!filters.condition || motorcycle.condition === filters.condition) &&
          (!filters.sellerType || motorcycle.sellerType === filters.sellerType) &&
          motorcycle.price >= minPrice &&
          motorcycle.price <= maxPrice &&
          motorcycle.year >= minYear &&
          motorcycle.engineSize >= engineSize &&
          motorcycle.mileage <= mileage
        )
      })
      .sort((a, b) => {
        if (sort === 'price-low') return a.price - b.price
        if (sort === 'price-high') return b.price - a.price
        if (sort === 'mileage') return a.mileage - b.mileage
        if (sort === 'year') return b.year - a.year
        return b.year - a.year || a.mileage - b.mileage
      })
  }, [allMotorcycles, filters, sort])

  const update = (key: keyof Filters, value: string) => onFilterChange({ ...filters, [key]: value })

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.24em] text-cyan-200/75">Marketplace</p>
          <h1 className="mt-2 text-4xl font-black text-white sm:text-5xl">Find a motorcycle that fits.</h1>
          <p className="mt-4 max-w-2xl text-slate-400">
            Filter by city, condition, seller type, engine size, mileage, and pricing confidence.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="secondary-button" onClick={() => setFiltersOpen((open) => !open)}>
            <Filter className="size-5" />
            Filters
          </button>
          <SelectField label="Sort" value={sort} onChange={onSortChange} compact>
            <option value="newest">Newest</option>
            <option value="price-low">Price low</option>
            <option value="price-high">Price high</option>
            <option value="mileage">Mileage</option>
            <option value="year">Year</option>
          </SelectField>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[320px_1fr]">
        <AnimatePresence initial={false}>
          {filtersOpen && (
            <motion.aside
              className="premium-panel h-fit rounded-[8px] p-4 backdrop-blur-2xl lg:sticky lg:top-24"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-black text-white">Advanced filters</h2>
                <SlidersHorizontal className="size-5 text-cyan-200" />
              </div>
              <div className="mt-5 grid gap-3">
                <InputField
                  label="Deep search"
                  value={filters.query}
                  placeholder="ABS, 125cc, imported, dealer, electric..."
                  onChange={(value) => update('query', value)}
                />
                <SelectField label="Brand" value={filters.brand} onChange={(value) => update('brand', value)}>
                  <option value="">All brands</option>
                  {brands.map((brand) => (
                    <option key={brand}>{brand}</option>
                  ))}
                </SelectField>
                <InputField label="Model" value={filters.model} placeholder="Ninja, Duke..." onChange={(value) => update('model', value)} />
                <div className="grid grid-cols-2 gap-3">
                  <InputField label="Min price" value={filters.minPrice} placeholder="8,000" onChange={(value) => update('minPrice', value)} />
                  <InputField label="Max price" value={filters.maxPrice} placeholder="40,000" onChange={(value) => update('maxPrice', value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <InputField label="Year from" value={filters.minYear} placeholder="2020" onChange={(value) => update('minYear', value)} />
                  <InputField label="Max km" value={filters.mileage} placeholder="20,000" onChange={(value) => update('mileage', value)} />
                </div>
                <SelectField label="City" value={filters.city} onChange={(value) => update('city', value)}>
                  <option value="">All cities</option>
                  {cities.map((city) => (
                    <option key={city}>{city}</option>
                  ))}
                </SelectField>
                <div>
                  <span className="field-label">City quick pick</span>
                  <div className="grid grid-cols-3 gap-2">
                    {cities.slice(0, 6).map((city) => (
                      <button
                        key={city}
                        type="button"
                        onClick={() => update('city', filters.city === city ? '' : city)}
                        className={cn(
                          'rounded-[8px] border border-white/10 bg-black/25 px-2 py-2 text-xs font-black text-slate-300 transition hover:border-cyan-300/35 hover:text-white',
                          filters.city === city && 'border-cyan-300/40 bg-cyan-300/15 text-cyan-100',
                        )}
                      >
                        {city}
                      </button>
                    ))}
                  </div>
                </div>
                <SelectField label="Condition" value={filters.condition} onChange={(value) => update('condition', value)}>
                  <option value="">Any</option>
                  <option>New</option>
                  <option>Used</option>
                </SelectField>
                <SelectField label="Seller type" value={filters.sellerType} onChange={(value) => update('sellerType', value)}>
                  <option value="">Any</option>
                  <option>Store</option>
                  <option>Private seller</option>
                </SelectField>
                <InputField label="Engine size from" value={filters.engineSize} placeholder="300 cc" onChange={(value) => update('engineSize', value)} />
                <button type="button" className="secondary-button justify-center" onClick={onResetFilters}>
                  <X className="size-5" />
                  Reset filters
                </button>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        <div>
          <div className="mb-4 flex items-center justify-between rounded-[8px] border border-white/10 bg-black/20 px-4 py-3">
            <p className="font-semibold text-slate-300">
              {filtered.length} motorcycles found
            </p>
            <p className="hidden text-sm text-slate-500 sm:block">TND pricing, Tunisia locations, mock MVP data</p>
          </div>
          {loading ? (
            <SkeletonGrid />
          ) : filtered.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((motorcycle, index) => (
                <MotorcycleCard
                  key={motorcycle.id}
                  motorcycle={motorcycle}
                  favorite={favorites.includes(motorcycle.id)}
                  comparing={compareIds.includes(motorcycle.id)}
                  index={index}
                  onView={() => onNavigate('details', motorcycle.id)}
                  onFavorite={() => onToggleFavorite(motorcycle.id)}
                  onCompare={() => onToggleCompare(motorcycle.id)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Search}
              title="No motorcycles match these filters"
              text="Try widening the price range, changing the city, or resetting advanced filters."
              action="Reset filters"
              onAction={onResetFilters}
            />
          )}
        </div>
      </div>
    </section>
  )
}

function DetailsPage({
  motorcycle,
  allMotorcycles,
  favorites,
  recentlyViewed,
  compareIds,
  onNavigate,
  onToggleFavorite,
  onToggleCompare,
}: {
  motorcycle: Motorcycle
  allMotorcycles: Motorcycle[]
  favorites: string[]
  recentlyViewed: Motorcycle[]
  compareIds: string[]
  onNavigate: (page: Page, id?: string) => void
  onToggleFavorite: (id: string) => void
  onToggleCompare: (id: string) => void
}) {
  const specs = [
    ['Engine size', `${motorcycle.engineSize} cc`, Route],
    ['Mileage', `${formatNumber(motorcycle.mileage)} km`, Gauge],
    ['Fuel type', motorcycle.fuelType, Fuel],
    ['Transmission', motorcycle.transmission, Timer],
    ['Color', motorcycle.color, Palette],
    ['Condition', motorcycle.condition, BadgeCheck],
    ['Paperwork', motorcycle.paperwork, FileCheck],
  ]
  const similar = allMotorcycles
    .filter((item) => item.id !== motorcycle.id && (item.category === motorcycle.category || item.brand === motorcycle.brand))
    .slice(0, 3)
  const estimatedMarket = Math.round(motorcycle.price * (motorcycle.deal === 'Good deal' ? 1.08 : motorcycle.deal === 'High price' ? 0.91 : 1))
  const gallery = motorcycle.gallery?.length ? motorcycle.gallery : [motorcycle.image || motorcycles[0].image]

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <button type="button" className="secondary-button mb-6" onClick={() => onNavigate('marketplace')}>
        <ArrowRight className="size-5 rotate-180" />
        Back to marketplace
      </button>
      <div className="grid gap-6 lg:grid-cols-[1.18fr_0.82fr]">
        <div className="grid gap-4">
          <MotoPoster motorcycle={motorcycle} large />
          <div className="grid grid-cols-3 gap-3">
            {gallery.map((image, index) => (
              <div key={image} className="relative h-28 overflow-hidden rounded-[8px] border border-white/10 bg-white/[0.04] sm:h-36">
                <img
                  src={image}
                  alt={`${motorcycle.brand} ${motorcycle.model} gallery ${index + 1}`}
                  className="size-full object-cover transition duration-500 hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
              </div>
            ))}
          </div>
        </div>
        <aside className="premium-panel h-fit rounded-[8px] p-5 backdrop-blur-2xl lg:sticky lg:top-24">
          <div className="flex flex-wrap gap-2">
            <Badge tone="cyan">{motorcycle.condition}</Badge>
            <Badge tone={motorcycle.sellerType === 'Store' ? 'blue' : 'orange'}>{motorcycle.sellerType}</Badge>
            <Badge tone={motorcycle.deal === 'Good deal' ? 'green' : motorcycle.deal === 'High price' ? 'red' : 'slate'}>
              {motorcycle.deal}
            </Badge>
          </div>
          <h1 className="mt-5 text-4xl font-black text-white">
            {motorcycle.brand} {motorcycle.model} {motorcycle.year}
          </h1>
          <p className="mt-3 flex items-center gap-2 text-slate-300">
            <MapPin className="size-5 text-cyan-200" />
            {motorcycle.city}
          </p>
          <p className="mt-6 text-4xl font-black text-white">{formatTnd(motorcycle.price)}</p>
          <div className="mt-5 rounded-[8px] border border-cyan-300/20 bg-cyan-300/10 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-cyan-100/70">Price analysis</p>
                <p className="mt-1 text-lg font-black text-white">{motorcycle.deal}</p>
              </div>
              <CircleDollarSign className="size-8 text-cyan-200" />
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              Estimated market reference: <span className="font-black text-white">{formatTnd(estimatedMarket)}</span>.
            </p>
          </div>
          <div className="mt-6 rounded-[8px] border border-white/10 bg-black/20 p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-slate-400">Seller</p>
                <p className="text-xl font-black text-white">{motorcycle.sellerName}</p>
                <p className="mt-1 flex items-center gap-1 text-sm text-slate-400">
                  <Star className="size-4 fill-orange-300 text-orange-300" />
                  {motorcycle.sellerRating} rating
                </p>
              </div>
              <TrustScore score={motorcycle.trustScore} />
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button type="button" className="primary-button justify-center">
              <Phone className="size-5" />
              Contact seller
            </button>
            <button type="button" className="secondary-button justify-center border-emerald-300/25 bg-emerald-300/10 text-emerald-100">
              <MessageCircle className="size-5" />
              WhatsApp
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="button" className="secondary-button justify-center" onClick={() => onToggleFavorite(motorcycle.id)}>
              <Heart className={cn('size-5', favorites.includes(motorcycle.id) && 'fill-current text-red-200')} />
              Favorite
            </button>
            <button type="button" className="secondary-button justify-center" onClick={() => onToggleCompare(motorcycle.id)}>
              <Scale className={cn('size-5', compareIds.includes(motorcycle.id) && 'text-cyan-200')} />
              Compare
            </button>
          </div>
        </aside>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="rounded-[8px] border border-white/10 bg-white/[0.05] p-5 backdrop-blur-2xl">
          <h2 className="text-2xl font-black text-white">Specifications</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {specs.map(([label, value, Icon]) => (
              <div key={label as string} className="flex items-center gap-3 rounded-[8px] border border-white/10 bg-black/20 p-4">
                <Icon className="size-5 text-cyan-200" />
                <div>
                  <p className="text-sm text-slate-500">{label as string}</p>
                  <p className="font-bold text-white">{value as string}</p>
                </div>
              </div>
            ))}
          </div>
          <h2 className="mt-8 text-2xl font-black text-white">Description</h2>
          <p className="mt-3 leading-8 text-slate-300">{motorcycle.description}</p>
          <div className="mt-8 overflow-hidden rounded-[8px] border border-white/10 bg-black/25">
            <div className="flex items-center justify-between border-b border-white/10 p-4">
              <div>
                <h2 className="text-xl font-black text-white">3D Preview</h2>
                <p className="mt-1 text-sm text-slate-500">Rotate, zoom, and inspect a generic showroom motorcycle model.</p>
              </div>
              <Gauge className="size-6 text-cyan-200" />
            </div>
            <div className="relative hidden h-72 md:block">
              <Canvas className="!absolute inset-0" shadows camera={{ position: [0, 0.3, 4.6], fov: 42 }} dpr={[1, 1.5]}>
                <Suspense fallback={<ModelLoader />}>
                  <ModelErrorBoundary fallback={<ShowroomFallback />}>
                    <DetailsPreviewModel accent={motorcycle.accent} />
                  </ModelErrorBoundary>
                </Suspense>
              </Canvas>
            </div>
          </div>
        </div>

        <div className="grid gap-5">
          <div className="rounded-[8px] border border-white/10 bg-white/[0.05] p-5 backdrop-blur-2xl">
            <h2 className="text-xl font-black text-white">Safety tips for buyers</h2>
            <ul className="mt-4 grid gap-3 text-sm leading-6 text-slate-300">
              <li>Meet in a public place and inspect the motorcycle in daylight.</li>
              <li>Check carte grise, service records, VIN, and seller identity.</li>
              <li>Use a trusted mechanic before paying a deposit.</li>
            </ul>
          </div>
          {recentlyViewed.length > 0 && (
            <div className="rounded-[8px] border border-white/10 bg-white/[0.05] p-5 backdrop-blur-2xl">
              <h2 className="text-xl font-black text-white">Recently viewed</h2>
              <div className="mt-4 grid gap-3">
                {recentlyViewed.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate('details', item.id)}
                    className="flex items-center justify-between rounded-[8px] border border-white/10 bg-black/20 p-3 text-left hover:bg-white/10"
                  >
                    <span className="font-bold text-white">{item.brand} {item.model}</span>
                    <span className="text-sm text-cyan-200">{formatTnd(item.price)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <FeaturedSection
        title="Similar motorcycles"
        subtitle="Comparable listings by brand or category."
        motorcycles={similar}
        favorites={favorites}
        compareIds={compareIds}
        onNavigate={onNavigate}
        onToggleFavorite={onToggleFavorite}
        onToggleCompare={onToggleCompare}
      />
    </section>
  )
}

function SellPage({ onAddListing }: { onAddListing: (listing: Motorcycle) => void }) {
  const [form, setForm] = useState<SellFormValues>(initialSellForm)
  const [files, setFiles] = useState<string[]>([])
  const [published, setPublished] = useState(false)

  const preview: Motorcycle = {
    id: `custom-${Date.now()}`,
    brand: form.brand,
    model: form.model || 'Your model',
    category: 'Naked Bikes',
    price: Number(form.price) || 0,
    city: form.city,
    year: Number(form.year) || 2024,
    mileage: Number(form.mileage) || 0,
    condition: form.condition,
    sellerType: form.sellerType,
    engineSize: Number(form.engineSize) || 125,
    fuelType: 'Petrol',
    transmission: 'Manual',
    color: 'Custom',
    paperwork: 'To be confirmed',
    sellerName: form.sellerType === 'Store' ? 'Your store' : 'Private seller',
    sellerPhone: form.phone || '+216 -- --- ---',
    sellerRating: 4.2,
    trustScore: form.phone && form.description ? 78 : 52,
    description: form.description || 'Your listing description will appear here.',
    deal: 'Fair price',
    accent: '#0ea5ff',
    image: motorcycles[0].image,
    gallery: motorcycles[0].gallery,
    imageCredit: 'Preview image - replace with uploaded photos',
  }

  const update = (key: keyof SellFormValues, value: string) => {
    setForm((current) => ({ ...current, [key]: value }))
    setPublished(false)
  }

  const submit = () => {
    const listing = {
      ...preview,
      id: `custom-${crypto.randomUUID()}`,
      sellerName: form.sellerType === 'Store' ? 'New Leksiba Store' : 'Private seller',
    }
    onAddListing(listing)
    setPublished(true)
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.24em] text-cyan-200/75">Sell motorcycle</p>
          <h1 className="mt-2 text-4xl font-black text-white sm:text-5xl">List your bike beautifully.</h1>
          <p className="mt-4 max-w-2xl text-slate-400">
            A fast localStorage-powered form now, with clean data fields ready for an API later.
          </p>
          <div className="mt-8 rounded-[8px] border border-white/10 bg-white/[0.055] p-5 backdrop-blur-2xl">
            <div className="grid gap-4 md:grid-cols-2">
              <SelectField label="Brand" value={form.brand} onChange={(value) => update('brand', value)}>
                {brands.map((brand) => (
                  <option key={brand}>{brand}</option>
                ))}
              </SelectField>
              <InputField label="Model" value={form.model} placeholder="MT-07" onChange={(value) => update('model', value)} />
              <InputField label="Year" value={form.year} placeholder="2022" onChange={(value) => update('year', value)} />
              <InputField label="Price" value={form.price} placeholder="32500" onChange={(value) => update('price', value)} />
              <SelectField label="City" value={form.city} onChange={(value) => update('city', value)}>
                {cities.map((city) => (
                  <option key={city}>{city}</option>
                ))}
              </SelectField>
              <InputField label="Mileage" value={form.mileage} placeholder="7800" onChange={(value) => update('mileage', value)} />
              <InputField label="Engine size" value={form.engineSize} placeholder="689" onChange={(value) => update('engineSize', value)} />
              <SelectField label="Condition" value={form.condition} onChange={(value) => update('condition', value as Condition)}>
                <option>New</option>
                <option>Used</option>
              </SelectField>
              <SelectField label="Seller type" value={form.sellerType} onChange={(value) => update('sellerType', value as SellerType)}>
                <option>Store</option>
                <option>Private seller</option>
              </SelectField>
              <InputField label="Phone number" value={form.phone} placeholder="+216 22 000 000" onChange={(value) => update('phone', value)} />
            </div>
            <label className="mt-4 block">
              <span className="field-label">Description</span>
              <textarea
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                className="field-input min-h-32 resize-y"
                placeholder="Service history, upgrades, condition, paperwork..."
              />
            </label>
            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-[8px] border border-dashed border-cyan-300/30 bg-cyan-300/5 p-8 text-center hover:bg-cyan-300/10">
              <Upload className="size-8 text-cyan-200" />
              <span className="mt-3 font-bold text-white">Upload images UI</span>
              <span className="mt-1 text-sm text-slate-400">Choose files to preview their names locally.</span>
              <input
                type="file"
                multiple
                className="sr-only"
                onChange={(event) =>
                  setFiles(Array.from(event.target.files ?? []).map((file) => file.name).slice(0, 4))
                }
              />
            </label>
            {files.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {files.map((file) => (
                  <Badge key={file} tone="slate">{file}</Badge>
                ))}
              </div>
            )}
            <button type="button" className="primary-button mt-5 w-full justify-center" onClick={submit}>
              <Send className="size-5" />
              Publish mock listing
            </button>
            {published && (
              <p className="mt-3 rounded-[8px] border border-emerald-300/20 bg-emerald-300/10 p-3 text-sm font-semibold text-emerald-100">
                Listing saved in localStorage and added to the marketplace.
              </p>
            )}
          </div>
        </div>
        <aside className="lg:sticky lg:top-28 lg:h-fit">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-slate-400">Live preview</p>
          <MotorcycleCard
            motorcycle={preview}
            favorite={false}
            comparing={false}
            index={0}
            onView={() => undefined}
            onFavorite={() => undefined}
            onCompare={() => undefined}
          />
        </aside>
      </div>
    </section>
  )
}

function StoresPage() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.24em] text-cyan-200/75">Dealers</p>
      <h1 className="mt-2 text-4xl font-black text-white sm:text-5xl">Verified motorcycle stores.</h1>
      <p className="mt-4 max-w-2xl text-slate-400">
        Dealer profiles with trust scores, ratings, listing counts, and specialties.
      </p>
      <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {dealers.map((dealer) => (
          <DealerCard key={dealer.id} dealer={dealer} />
        ))}
      </div>
    </section>
  )
}

function DealerCard({ dealer }: { dealer: (typeof dealers)[number] }) {
  return (
    <motion.article
      className="group overflow-hidden rounded-[8px] border border-white/10 bg-white/[0.055] backdrop-blur-2xl transition hover:-translate-y-1 hover:border-cyan-300/35"
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
    >
      <div className="relative h-44 overflow-hidden">
        <img src={dealer.image} alt={`${dealer.name} inventory`} className="size-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#05070d] via-black/28 to-transparent" />
        <div className="absolute left-4 top-4 grid size-12 place-items-center rounded-[8px] border border-cyan-300/20 bg-cyan-300/10 backdrop-blur">
          <Store className="size-6 text-cyan-200" />
        </div>
        {dealer.verified && (
          <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-[8px] border border-emerald-300/25 bg-emerald-300/10 px-2.5 py-1 text-xs font-bold text-emerald-100 backdrop-blur">
            <BadgeCheck className="size-4" />
            Verified
          </span>
        )}
      </div>
      <div className="p-5">
        <h3 className="text-2xl font-black text-white">{dealer.name}</h3>
        <p className="mt-2 flex items-center gap-2 text-slate-400">
          <MapPin className="size-4 text-cyan-200" />
          {dealer.city}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-[8px] border border-white/10 bg-black/20 p-3">
            <p className="text-sm text-slate-500">Rating</p>
            <p className="mt-1 flex items-center gap-1 font-black text-white">
              <Star className="size-4 fill-orange-300 text-orange-300" />
              {dealer.rating}
            </p>
          </div>
          <div className="rounded-[8px] border border-white/10 bg-black/20 p-3">
            <p className="text-sm text-slate-500">Listings</p>
            <p className="mt-1 font-black text-white">{dealer.listings}</p>
          </div>
        </div>
        <div className="mt-5">
          <TrustScore score={dealer.trustScore} />
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {dealer.specialties.map((specialty) => (
            <Badge key={specialty} tone="slate">{specialty}</Badge>
          ))}
        </div>
        <button type="button" className="secondary-button mt-5 w-full justify-center">
          <Eye className="size-5" />
          View store
        </button>
      </div>
    </motion.article>
  )
}

function TrustScore({ score }: { score: number }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-400">Trust score</span>
        <span className="text-sm font-black text-cyan-100">{score}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-orange-300"
          initial={{ width: 0 }}
          whileInView={{ width: `${score}%` }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>
    </div>
  )
}

function FavoritesPage({
  favorites,
  compareIds,
  onNavigate,
  onToggleFavorite,
  onToggleCompare,
}: {
  favorites: Motorcycle[]
  compareIds: string[]
  onNavigate: (page: Page, id?: string) => void
  onToggleFavorite: (id: string) => void
  onToggleCompare: (id: string) => void
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.24em] text-cyan-200/75">Favorites</p>
      <h1 className="mt-2 text-4xl font-black text-white sm:text-5xl">Your saved motorcycles.</h1>
      {favorites.length > 0 ? (
        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {favorites.map((motorcycle, index) => (
            <MotorcycleCard
              key={motorcycle.id}
              motorcycle={motorcycle}
              favorite
              comparing={compareIds.includes(motorcycle.id)}
              index={index}
              onView={() => onNavigate('details', motorcycle.id)}
              onFavorite={() => onToggleFavorite(motorcycle.id)}
              onCompare={() => onToggleCompare(motorcycle.id)}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Heart}
          title="No favorites yet"
          text="Tap the heart on motorcycles you like and they will stay saved in localStorage."
          action="Explore motorcycles"
          onAction={() => onNavigate('marketplace')}
        />
      )}
    </section>
  )
}

function CompareTray({ motorcycles: items, onClear }: { motorcycles: Motorcycle[]; onClear: () => void }) {
  if (items.length === 0) return null

  return (
    <motion.div
      className="fixed inset-x-4 bottom-20 z-40 mx-auto max-w-4xl overflow-hidden rounded-[8px] border border-cyan-300/25 bg-[#07101c]/94 p-3 shadow-2xl shadow-cyan-950/40 backdrop-blur-2xl lg:bottom-6"
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 80, opacity: 0 }}
    >
      <div className="garage-lights pointer-events-none absolute inset-0 opacity-70" />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Scale className="size-5 text-cyan-200" />
          <div>
            <p className="font-black text-white">Compare motorcycles</p>
            <p className="text-sm text-slate-400">
              {items.map((item) => `${item.brand} ${item.model}`).join(' vs ')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="icon-button" onClick={onClear} aria-label="Clear compare tray">
            <X className="size-5" />
          </button>
        </div>
      </div>
      <div className="relative z-10 mt-3 grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-3 rounded-[8px] border border-white/10 bg-black/25 p-2">
            <img src={item.image || motorcycles[0].image} alt="" className="h-16 w-24 rounded-[8px] object-cover" />
            <div>
              <p className="font-black text-white">{item.brand} {item.model}</p>
              <p className="text-sm text-cyan-200">{formatTnd(item.price)}</p>
              <p className="text-xs text-slate-500">{item.year} - {formatNumber(item.mileage)} km - {item.engineSize} cc</p>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  )
}

function MobileQuickSearch({ onNavigate }: { onNavigate: () => void }) {
  return (
    <button
      type="button"
      onClick={onNavigate}
      className="fixed bottom-5 right-4 z-40 grid size-14 place-items-center rounded-[8px] border border-cyan-300/30 bg-cyan-300/20 text-cyan-50 shadow-[0_0_34px_rgba(14,165,255,0.45)] backdrop-blur-xl lg:hidden"
      aria-label="Open quick search"
    >
      <Search className="size-6" />
    </button>
  )
}

function Footer({ onNavigate }: { onNavigate: (page: Page) => void }) {
  return (
    <footer className="mt-10 border-t border-white/10 bg-black/20 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 md:flex-row md:items-center">
        <div>
          <p className="text-xl font-black tracking-[0.18em] text-white">LEKSIBA</p>
          <p className="mt-1 text-sm text-slate-500">Tunisia's Smart Motorcycle Marketplace</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {navItems.map((item) => (
            <button
              key={item.page}
              type="button"
              className="rounded-[8px] px-3 py-2 text-sm font-semibold text-slate-400 hover:bg-white/10 hover:text-white"
              onClick={() => onNavigate(item.page)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </footer>
  )
}

function InputField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  placeholder?: string
  onChange: (value: string) => void
}) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="field-input"
      />
    </label>
  )
}

function SelectField({
  label,
  value,
  children,
  compact,
  onChange,
}: {
  label: string
  value: string
  children: React.ReactNode
  compact?: boolean
  onChange: (value: string) => void
}) {
  return (
    <label className={cn('block', compact && 'min-w-36')}>
      <span className="field-label">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="field-input">
        {children}
      </select>
    </label>
  )
}

function SkeletonGrid() {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((item) => (
        <div key={item} className="overflow-hidden rounded-[8px] border border-white/10 bg-white/[0.04]">
          <div className="h-56 animate-pulse bg-white/10" />
          <div className="space-y-3 p-4">
            <div className="h-5 w-2/3 animate-pulse rounded bg-white/10" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-white/10" />
            <div className="grid grid-cols-3 gap-2">
              <div className="h-14 animate-pulse rounded-[8px] bg-white/10" />
              <div className="h-14 animate-pulse rounded-[8px] bg-white/10" />
              <div className="h-14 animate-pulse rounded-[8px] bg-white/10" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: typeof Heart
  title: string
  text: string
  action: string
  onAction: () => void
}) {
  return (
    <div className="mt-8 rounded-[8px] border border-white/10 bg-white/[0.055] p-10 text-center backdrop-blur-2xl">
      <div className="mx-auto grid size-20 place-items-center rounded-[8px] border border-cyan-300/20 bg-cyan-300/10">
        <Icon className="size-10 text-cyan-200" />
      </div>
      <h2 className="mt-6 text-2xl font-black text-white">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-slate-400">{text}</p>
      <button type="button" className="primary-button mx-auto mt-6" onClick={onAction}>
        <ArrowRight className="size-5" />
        {action}
      </button>
    </div>
  )
}

export default App
