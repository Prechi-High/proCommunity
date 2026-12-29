import { MomentThumb } from "@/components/moments/MomentThumb";
import { SafeImage } from "@/components/ui/Primitives";
import type {
  Product,
  CreatorProfile,
  Circle, Routine,
  PulseMoment,
} from "@/types/unmask";

interface DiscoverSearchResultsProps {
  products: Product[];
  creators: CreatorProfile[];
  circles: Circle[];
  routines: Routine[];
  moments: PulseMoment[];
  onSelectProduct: (id: string) => void;
  onSelectCreator: (id: string) => void;
  onSelectCircle: (id: string) => void;
  onSelectRoutine: (id: string) => void;
  onSelectMoment: (id: string) => void;
  query: string;
  onResetSearch: () => void;
}

export function DiscoverSearchResults({
  products,
  creators,
  circles,
  routines,
  moments,
  onSelectProduct,
  onSelectCreator,
  onSelectCircle,
  onSelectRoutine,
  onSelectMoment,
  query,
  onResetSearch,
}: DiscoverSearchResultsProps) {
  const hasAny =
    products.length > 0 ||
    creators.length > 0 ||
    circles.length > 0 ||
    routines.length > 0 ||
    moments.length > 0;

  if (!hasAny) {
    return (
      <div className="py-20 text-center space-y-3">
        <div className="w-14 h-14 rounded-full bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] flex items-center justify-center mx-auto text-[#690719] dark:text-[#D1687A]">
          <span className="text-xl font-bold">?</span>
        </div>
        <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F5F3F2]">
          No results for &ldquo;{query}&rdquo;
        </h2>
        <p className="text-[14px] text-[#6B6B6B] dark:text-[#A8A1A2] max-w-[320px] mx-auto leading-relaxed">
          Try searching for a different skincare brand, creator name, routine, or ingredient term.
        </p>
        <button
          type="button"
          onClick={onResetSearch}
          className="mt-2 min-h-[42px] px-5 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white text-[13px] font-semibold cursor-pointer shadow-sm"
        >
          Clear Search
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Products Group */}
      {products.length > 0 ? (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#6B6B6B] dark:text-[#A8A1A2]">
              Products
            </h2>
            <span className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
              {products.length}
            </span>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] rounded-[18px] divide-y divide-[#E8E7E5] dark:divide-[#261C1F] overflow-hidden">
            {products.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProduct(p.id)}
                className="w-full p-3.5 flex items-center gap-3 text-left hover:bg-[#F9F8F7] dark:hover:bg-[#181013] transition-colors cursor-pointer"
              >
                <div className="w-12 h-12 rounded-[12px] bg-[#F4F1EF] dark:bg-[#1B1316] border border-[#ECE8E6] dark:border-[#261C1F] overflow-hidden shrink-0 p-1">
                  <SafeImage
                    src={p.heroImageUrl}
                    alt={p.name}
                    fallbackLabel={p.brand}
                    className="w-full h-full object-cover rounded-[8px]"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                    {p.name}
                  </p>
                  <p className="text-[12.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                    {p.brand} {p.price !== undefined ? `· $${p.price}` : ""}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {moments.length > 0 ? (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#6B6B6B] dark:text-[#A8A1A2]">
              Moments
            </h2>
            <span className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
              {moments.length}
            </span>
          </div>
          <div className="bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] rounded-[18px] divide-y divide-[#E8E7E5] dark:divide-[#261C1F] overflow-hidden">
            {moments.map((moment) => (
              <button
                key={moment.id}
                type="button"
                onClick={() => onSelectMoment(moment.id)}
                className="w-full p-3.5 flex items-center gap-3 text-left hover:bg-[#F9F8F7] dark:hover:bg-[#181013] transition-colors cursor-pointer"
              >
                <MomentThumb
                  src={moment.media}
                  mediaType={moment.mediaType}
                  alt={moment.caption}
                  className="w-12 h-12 rounded-[12px] object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                    {moment.name}
                  </p>
                  <p className="text-[12.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                    {moment.caption}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Creators Group */}
      {creators.length > 0 ? (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#6B6B6B] dark:text-[#A8A1A2]">
              Creators
            </h2>
            <span className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
              {creators.length}
            </span>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] rounded-[18px] divide-y divide-[#E8E7E5] dark:divide-[#261C1F] overflow-hidden">
            {creators.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCreator(c.id)}
                className="w-full p-3.5 flex items-center gap-3 text-left hover:bg-[#F9F8F7] dark:hover:bg-[#181013] transition-colors cursor-pointer"
              >
                <SafeImage
                  src={c.avatar}
                  alt={c.name}
                  className="w-12 h-12 rounded-full object-cover shrink-0 border border-[#E8E7E5] dark:border-[#261C1F]"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                    {c.name}
                  </p>
                  <p className="text-[12.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                    @{c.handle} · {c.skinContext}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Circles Group */}
      {circles.length > 0 ? (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#6B6B6B] dark:text-[#A8A1A2]">
              Circles
            </h2>
            <span className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
              {circles.length}
            </span>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] rounded-[18px] divide-y divide-[#E8E7E5] dark:divide-[#261C1F] overflow-hidden">
            {circles.map((circle) => (
              <button
                key={circle.id}
                type="button"
                onClick={() => onSelectCircle(circle.id)}
                className="w-full p-3.5 flex items-center gap-3 text-left hover:bg-[#F9F8F7] dark:hover:bg-[#181013] transition-colors cursor-pointer"
              >
                <SafeImage
                  src={circle.avatarImage || circle.coverImage}
                  alt={circle.name}
                  className="w-12 h-12 rounded-[12px] object-cover shrink-0 border border-[#E8E7E5] dark:border-[#261C1F]"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                    {circle.name}
                  </p>
                  <p className="text-[12.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                    {circle.memberCount} members · {circle.topic}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Routines Group */}
      {routines.length > 0 ? (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#6B6B6B] dark:text-[#A8A1A2]">
              Routines
            </h2>
            <span className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
              {routines.length}
            </span>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] rounded-[18px] divide-y divide-[#E8E7E5] dark:divide-[#261C1F] overflow-hidden">
            {routines.map((routine) => (
              <button
                key={routine.id}
                type="button"
                onClick={() => onSelectRoutine(routine.id)}
                className="w-full p-3.5 flex items-center gap-3 text-left hover:bg-[#F9F8F7] dark:hover:bg-[#181013] transition-colors cursor-pointer"
              >
                <div className="w-12 h-12 rounded-[12px] bg-[#F5EEF0] dark:bg-[#231519] text-[#690719] dark:text-[#D1687A] flex items-center justify-center font-bold text-[15px] shrink-0 border border-[#E8E7E5] dark:border-[#261C1F]">
                  {routine.title.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                    {routine.title}
                  </p>
                  <p className="text-[12.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                    {routine.timeOfDay} · {routine.steps.length} steps
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
