import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp, Info, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import type { DocumentType, MatchType, VehicleSearchHit, VehicleSearchParams } from '@/api/types';
import { searchVehicles } from '@/api/vehicles';
import { Badge, Button, EmptyState, ErrorState, Input, Select, Spinner } from '@/components/ui';
import { ru } from '@/i18n/ru';
import { mapApiError } from '@/lib/errors';

export interface VehicleSearchSidebarProps {
  selectedVin: string | null;
  onSelectVehicle: (vin: string) => void;
}

const MATCH_BADGE_VARIANT: Record<MatchType, 'accent' | 'neutral' | 'success' | 'warning'> = {
  exact: 'success',
  partial: 'accent',
  semantic: 'warning',
  filter: 'neutral',
};

function hasAnySearchParam(params: VehicleSearchParams): boolean {
  return Boolean(
    params.q?.trim() ||
    params.vin?.trim() ||
    params.plate_number?.trim() ||
    params.owner_name?.trim() ||
    params.document_type,
  );
}

export function VehicleSearchSidebar({ selectedVin, onSelectVehicle }: VehicleSearchSidebarProps) {
  const navigate = useNavigate();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [q, setQ] = useState('');
  const [vinFilter, setVinFilter] = useState('');
  const [plateFilter, setPlateFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState<DocumentType | ''>('');
  const [trackedVins, setTrackedVins] = useState<string[]>([]);

  const rawParams = useMemo<VehicleSearchParams>(
    () => ({
      q,
      vin: vinFilter,
      plate_number: plateFilter,
      owner_name: ownerFilter,
      document_type: docTypeFilter,
    }),
    [q, vinFilter, plateFilter, ownerFilter, docTypeFilter],
  );

  const [debouncedParams, setDebouncedParams] = useState<VehicleSearchParams>(rawParams);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedParams(rawParams);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [rawParams]);

  const canSearch = hasAnySearchParam(debouncedParams);

  const { data, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['vehicles-search', debouncedParams],
    queryFn: ({ signal }) => searchVehicles(debouncedParams, signal),
    enabled: canSearch,
    retry: false,
  });

  const activeFiltersCount = [vinFilter, plateFilter, ownerFilter, docTypeFilter].filter(
    (v) => v.trim().length > 0,
  ).length;

  const handleClearFilters = () => {
    setVinFilter('');
    setPlateFilter('');
    setOwnerFilter('');
    setDocTypeFilter('');
  };

  const trackedSet = useMemo(() => new Set(trackedVins), [trackedVins]);

  const toggleTrackedVin = (vin: string) => {
    setTrackedVins((prev) =>
      prev.includes(vin) ? prev.filter((item) => item !== vin) : [...prev, vin],
    );
  };

  const handleTrackSelected = () => {
    if (trackedVins.length === 0) return;
    const encoded = trackedVins.map((v) => encodeURIComponent(v)).join(',');
    navigate(`/routes?vins=${encoded}`);
  };

  const semanticNotice =
    data?.semantic.status === 'no_embeddings'
      ? ru.vehicles.semanticNotices.no_embeddings
      : data?.semantic.status === 'disabled'
        ? ru.vehicles.semanticNotices.disabled
        : null;

  const mappedError = isError ? mapApiError(error) : null;
  const errorMessage =
    mappedError?.code === 'dependency_unavailable'
      ? ru.errors.actions.semanticUnavailable
      : mappedError?.message;

  return (
    <aside className="flex flex-col gap-4 rounded-md border border-ink/20 bg-bg p-4 lg:min-h-0">
      <div className="flex flex-col gap-2.5 shrink-0">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={ru.vehicles.searchPlaceholder}
          aria-label={ru.vehicles.searchPlaceholder}
          rightSlot={
            q ? (
              <button
                type="button"
                onClick={() => setQ('')}
                aria-label={ru.app.common.clear}
                className="text-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <Search className="h-4 w-4 text-muted" />
            )
          }
        />

        <div className="flex items-center justify-between gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setFiltersOpen((prev) => !prev)}
            icon={<SlidersHorizontal className="h-3.5 w-3.5" />}
          >
            <span className="inline-flex items-center gap-1">
              {ru.vehicles.filtersToggle}
              {activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}
              {filtersOpen ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
              )}
            </span>
          </Button>

          {activeFiltersCount > 0 ? (
            <Button variant="ghost" size="sm" onClick={handleClearFilters}>
              {ru.vehicles.filtersClear}
            </Button>
          ) : null}
        </div>

        {filtersOpen ? (
          <div className="grid grid-cols-1 gap-2.5 border-t border-ink/15 pt-3">
            <Input
              label={ru.vehicles.filters.vin}
              value={vinFilter}
              onChange={(e) => setVinFilter(e.target.value)}
              className="font-mono"
            />
            <Input
              label={ru.vehicles.filters.plate_number}
              value={plateFilter}
              onChange={(e) => setPlateFilter(e.target.value)}
            />
            <Input
              label={ru.vehicles.filters.owner_name}
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
            />
            <Select
              label={ru.vehicles.filters.document_type}
              value={docTypeFilter}
              onChange={(e) => setDocTypeFilter(e.target.value as DocumentType | '')}
              options={[
                { value: '', label: ru.vehicles.filters.allTypes },
                { value: 'СТС', label: ru.documents.types.СТС },
                { value: 'ПТС', label: ru.documents.types.ПТС },
                { value: 'ЭПТС', label: ru.documents.types.ЭПТС },
              ]}
            />
          </div>
        ) : null}
      </div>

      {trackedVins.length > 0 ? (
        <div className="rounded-md border border-ink bg-accent/25 p-3 flex flex-col gap-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink tabular-nums">
              {ru.vehicles.selectedForTracking}: {trackedVins.length}
            </span>
            <button
              type="button"
              onClick={() => setTrackedVins([])}
              className="text-ink/80 hover:text-ink underline underline-offset-2 cursor-pointer"
            >
              {ru.vehicles.clearSelection}
            </button>
          </div>
          <Button
            variant="accent"
            size="sm"
            onClick={handleTrackSelected}
            icon={<MapPin className="h-3.5 w-3.5" />}
          >
            {ru.vehicles.trackSelectedButton}
          </Button>
        </div>
      ) : null}

      <div className="lg:min-h-0 lg:overflow-y-auto lg:-mr-2 lg:pr-2">
        {!canSearch ? (
          <EmptyState
            icon={<Search className="h-6 w-6" />}
            title={ru.vehicles.emptyQueryTitle}
            description={ru.vehicles.emptyQueryHint}
          />
        ) : isFetching && !data ? (
          <div className="flex items-center justify-center gap-2 py-8 text-muted">
            <Spinner size="md" />
            <span className="text-xs">{ru.app.common.loading}</span>
          </div>
        ) : mappedError && errorMessage ? (
          <ErrorState
            title={mappedError.title}
            message={errorMessage}
            onRetry={mappedError.canRetry ? () => void refetch() : undefined}
          />
        ) : data ? (
          <div className="flex flex-col gap-3">
            {semanticNotice ? (
              <div className="flex items-start gap-2 rounded border border-ink/20 bg-surface px-3 py-2 text-xs text-muted">
                <Info className="h-4 w-4 shrink-0 mt-0.5 text-ink" />
                <span>{semanticNotice}</span>
              </div>
            ) : null}

            <div className="flex items-center justify-between text-xs text-muted">
              <span>
                {ru.vehicles.foundCount}:{' '}
                <strong className="text-ink tabular-nums">{data.count}</strong>
              </span>
              {isFetching ? <Spinner size="sm" /> : null}
            </div>

            {data.vehicles.length === 0 ? (
              <EmptyState
                title={ru.vehicles.noResultsTitle}
                description={ru.vehicles.noResultsHint}
              />
            ) : (
              <ul className="flex flex-col gap-2">
                {data.vehicles.map((vehicle: VehicleSearchHit) => {
                  const vin = vehicle.vin;
                  const isSelected = Boolean(vin && selectedVin === vin);
                  const isChecked = Boolean(vin && trackedSet.has(vin));
                  const topMatchType: MatchType = vehicle.matches[0]?.match_type ?? 'filter';

                  return (
                    <li key={vin ?? vehicle.matches[0]?.document_id}>
                      <div
                        className={`flex items-start gap-2.5 rounded-md border p-3 transition-colors ${
                          isSelected
                            ? 'border-ink bg-accent/25'
                            : 'border-ink/20 bg-bg hover:border-ink/60 hover:bg-surface/60'
                        }`}
                      >
                        {vin ? (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleTrackedVin(vin)}
                            aria-label={`${ru.vehicles.selectVehicleCheckbox}: ${vin}`}
                            className="mt-1 h-4 w-4 shrink-0 accent-ink cursor-pointer"
                          />
                        ) : null}

                        <button
                          type="button"
                          disabled={!vin}
                          onClick={() => {
                            if (vin) onSelectVehicle(vin);
                          }}
                          className="flex-1 min-w-0 text-left cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-ink truncate">
                              {vehicle.name ?? vin ?? ru.app.common.notAvailable}
                            </span>
                            <Badge variant={MATCH_BADGE_VARIANT[topMatchType]}>
                              {ru.vehicles.matchTypes[topMatchType]}
                            </Badge>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                            {vin ? <span className="font-mono text-ink">{vin}</span> : null}
                            {vehicle.plate_number ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-ink">{vehicle.plate_number}</span>
                              </>
                            ) : null}
                          </div>

                          {vehicle.owner_name ? (
                            <p className="mt-1 truncate text-xs text-muted">{vehicle.owner_name}</p>
                          ) : null}

                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {vehicle.document_types.map((dt) => (
                              <Badge key={dt} variant="neutral">
                                {dt}
                              </Badge>
                            ))}
                          </div>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
