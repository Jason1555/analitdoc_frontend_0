import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { CarFront } from 'lucide-react';
import { ApiError } from '@/api/client';
import { getVehicleSummary } from '@/api/vehicles';
import { Badge, EmptyState } from '@/components/ui';
import { ru } from '@/i18n/ru';
import { VehicleDispatchTab } from '@/features/vehicles/VehicleDispatchTab';
import { VehicleDocumentsTab } from '@/features/vehicles/VehicleDocumentsTab';
import { VehicleSearchSidebar } from '@/features/vehicles/VehicleSearchSidebar';
import { VehicleStatusTab } from '@/features/vehicles/VehicleStatusTab';

type VehicleDetailTab = 'documents' | 'status' | 'dispatch';

export function VehiclesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedVin = searchParams.get('vin')?.trim() || null;
  const [activeTab, setActiveTab] = useState<VehicleDetailTab>('documents');

  const {
    data: summary,
    isError: summaryError,
    error: summaryErrObj,
  } = useQuery({
    queryKey: ['vehicle-summary', selectedVin],
    queryFn: ({ signal }) => getVehicleSummary(selectedVin as string, signal),
    enabled: Boolean(selectedVin),
    retry: false,
  });

  const handleSelectVehicle = (vin: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('vin', vin);
    setSearchParams(next);
  };

  const isSummaryNotFound =
    summaryError && summaryErrObj instanceof ApiError && summaryErrObj.status === 404;

  const tabs: ReadonlyArray<{ id: VehicleDetailTab; label: string }> = [
    { id: 'documents', label: ru.vehicles.tabs.documents },
    { id: 'status', label: ru.vehicles.tabs.status },
    { id: 'dispatch', label: ru.vehicles.tabs.dispatch },
  ];

  return (
    <div className="flex flex-col gap-6 lg:h-[calc(100dvh-6.75rem)] lg:min-h-[30rem]">
      <div className="border-b border-ink/15 pb-4 shrink-0">
        <h1 className="text-xl font-bold text-ink">{ru.vehicles.pageTitle}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] gap-6 items-start lg:items-stretch lg:flex-1 lg:min-h-0">
        <div className="lg:col-span-4 flex flex-col lg:min-h-0">
          <VehicleSearchSidebar selectedVin={selectedVin} onSelectVehicle={handleSelectVehicle} />
        </div>

        <section className="lg:col-span-8 flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto">
          {!selectedVin ? (
            <EmptyState
              icon={<CarFront className="h-8 w-8" />}
              title={ru.vehicles.selectVehicleTitle}
              description={ru.vehicles.selectVehicleHint}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="rounded-md border border-ink/20 bg-bg p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-ink">{summary?.name ?? selectedVin}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span className="font-mono font-semibold text-ink">{selectedVin}</span>
                      {summary?.plate_number ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-ink">{summary.plate_number}</span>
                        </>
                      ) : null}
                      {summary?.vehicle_type ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{summary.vehicle_type}</span>
                        </>
                      ) : null}
                      {summary?.owner_name ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{summary.owner_name}</span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {summary && !isSummaryNotFound ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {summary.document_types.map((dt) => (
                        <Badge key={dt} variant="neutral">
                          {dt}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center gap-1 border-t border-ink/15 pt-3 overflow-x-auto">
                  {tabs.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-3.5 py-1.5 rounded-md text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-accent text-ink border border-ink font-semibold'
                            : 'text-muted hover:text-ink hover:bg-surface border border-transparent'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeTab === 'documents' ? (
                <VehicleDocumentsTab vin={selectedVin} />
              ) : activeTab === 'status' ? (
                <VehicleStatusTab vin={selectedVin} />
              ) : (
                <VehicleDispatchTab vin={selectedVin} />
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
