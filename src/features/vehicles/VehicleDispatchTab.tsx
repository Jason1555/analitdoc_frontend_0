import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { dispatchVehicle, getVehicleDispatches, getVehicleRoutes } from '@/api/vehicles';
import type { DispatchLogStatus, MaintenanceStatus, RouteInfo } from '@/api/types';
import { Badge, Button, EmptyState, ErrorState, Modal, Spinner, useToast } from '@/components/ui';
import { ru } from '@/i18n/ru';
import { mapApiError, type MappedError } from '@/lib/errors';
import { formatDateTimeRu } from '@/lib/format';

function MaintenanceBadge({ status }: { status: MaintenanceStatus }) {
  const variant = status === 'ok' ? 'success' : status === 'due_soon' ? 'warning' : 'danger';
  const Icon = status === 'ok' ? CheckCircle2 : status === 'due_soon' ? AlertTriangle : XCircle;
  return (
    <Badge variant={variant} icon={<Icon className="h-3.5 w-3.5" />}>
      {ru.vehicles.dispatchTab.maintenanceStatuses[status]}
    </Badge>
  );
}

function DispatchStatusBadge({ status }: { status: DispatchLogStatus }) {
  const variant = status === 'sent' ? 'success' : status === 'pending' ? 'warning' : 'danger';
  const Icon = status === 'sent' ? CheckCircle2 : status === 'pending' ? Clock : XCircle;
  return (
    <Badge variant={variant} icon={<Icon className="h-3.5 w-3.5" />}>
      {ru.vehicles.dispatchTab.dispatchStatuses[status]}
    </Badge>
  );
}

export function VehicleDispatchTab({ vin }: { vin: string }) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const [confirmRoute, setConfirmRoute] = useState<RouteInfo | null>(null);
  const [dispatchError, setDispatchError] = useState<MappedError | null>(null);

  const routesQuery = useQuery({
    queryKey: ['vehicle-routes', vin],
    queryFn: ({ signal }) => getVehicleRoutes(vin, signal),
    retry: false,
  });

  const dispatchesQuery = useQuery({
    queryKey: ['vehicle-dispatches', vin],
    queryFn: ({ signal }) => getVehicleDispatches(vin, signal),
    retry: false,
  });

  const dispatchMutation = useMutation({
    mutationFn: (routeId: string) => dispatchVehicle(vin, { route_id: routeId }),
    onSuccess: () => {
      setConfirmRoute(null);
      setDispatchError(null);
      pushToast({
        tone: 'success',
        message: ru.vehicles.dispatchTab.dispatchSuccessToast,
      });
      void queryClient.invalidateQueries({ queryKey: ['vehicle-status', vin] });
      void queryClient.invalidateQueries({ queryKey: ['vehicle-routes', vin] });
      void queryClient.invalidateQueries({ queryKey: ['vehicle-dispatches', vin] });
    },
    onError: (err: unknown) => {
      const mapped = mapApiError(err);
      setDispatchError(mapped);
      setConfirmRoute(null);
      if (mapped.presentation === 'toast') {
        pushToast({ tone: 'danger', title: mapped.title, message: mapped.message });
      }
    },
  });

  const sortedDispatches = useMemo(() => {
    const items = dispatchesQuery.data ?? [];
    return [...items].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [dispatchesQuery.data]);

  if (routesQuery.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-muted">
        <Spinner size="md" />
        <span className="text-xs">{ru.app.common.loading}</span>
      </div>
    );
  }

  if (routesQuery.isError) {
    const mapped = mapApiError(routesQuery.error);
    return (
      <ErrorState
        title={mapped.title}
        message={mapped.message}
        onRetry={mapped.canRetry ? () => void routesQuery.refetch() : undefined}
      />
    );
  }

  const routesData = routesQuery.data;
  if (!routesData) return null;

  const { vehicle, eligibility, routes } = routesData;

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-md border border-ink/20 bg-bg p-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-ink">
            {ru.vehicles.dispatchTab.eligibilityTitle}
          </h3>
          {eligibility.allowed ? (
            <Badge variant="success" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
              {ru.vehicles.dispatchTab.allowed}
            </Badge>
          ) : (
            <Badge variant="danger" icon={<ShieldAlert className="h-3.5 w-3.5" />}>
              {ru.vehicles.dispatchTab.denied}
            </Badge>
          )}
        </div>

        {vehicle === null ? (
          <div className="rounded border border-danger-border bg-danger-bg px-3.5 py-2.5 text-xs text-danger font-medium">
            {ru.vehicles.dispatchTab.unknownExternal}
          </div>
        ) : (
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-ink/15 pt-3 text-xs">
            <div>
              <dt className="text-muted">{ru.vehicles.dispatchTab.pretripLabel}</dt>
              <dd className="mt-1">
                {vehicle.pretrip_passed ? (
                  <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
                    {ru.vehicles.dispatchTab.pretripPassed}
                  </Badge>
                ) : (
                  <Badge variant="danger" icon={<XCircle className="h-3.5 w-3.5" />}>
                    {ru.vehicles.dispatchTab.pretripFailed}
                  </Badge>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{ru.vehicles.dispatchTab.maintenanceLabel}</dt>
              <dd className="mt-1">
                <MaintenanceBadge status={vehicle.maintenance_status} />
              </dd>
            </div>
            <div>
              <dt className="text-muted">{ru.vehicles.dispatchTab.nextDueLabel}</dt>
              <dd className="mt-1 font-mono text-sm font-medium text-ink tabular-nums">
                {vehicle.next_due_date ?? ru.app.common.notAvailable}
              </dd>
            </div>
          </dl>
        )}

        {eligibility.reasons.length > 0 ? (
          <div className="rounded border border-danger-border bg-danger-bg p-3 flex flex-col gap-1.5">
            <p className="text-xs font-semibold text-danger">
              {ru.vehicles.dispatchTab.reasonsTitle}
            </p>
            <ul className="list-disc pl-4 text-xs text-ink flex flex-col gap-1">
              {eligibility.reasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {eligibility.warnings.length > 0 ? (
          <div className="rounded border border-warning-border bg-warning-bg p-3 flex flex-col gap-1.5">
            <p className="text-xs font-semibold text-warning">
              {ru.vehicles.dispatchTab.warningsTitle}
            </p>
            <ul className="list-disc pl-4 text-xs text-ink flex flex-col gap-1">
              {eligibility.warnings.map((warn, idx) => (
                <li key={idx}>{warn}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {dispatchError ? (
        <div
          role="alert"
          className="rounded-md border border-danger-border bg-danger-bg p-4 flex flex-col gap-2"
        >
          <div className="flex items-start gap-2.5 text-xs">
            <ShieldAlert className="h-4 w-4 text-danger shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-danger">{dispatchError.title}</p>
              <p className="mt-0.5 text-ink">{dispatchError.message}</p>
            </div>
          </div>
          {dispatchError.code === 'not_eligible' &&
          Array.isArray(dispatchError.details?.reasons) &&
          dispatchError.details.reasons.length > 0 ? (
            <ul className="list-disc pl-6 text-xs text-ink">
              {dispatchError.details.reasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-ink">{ru.vehicles.dispatchTab.routesTitle}</h3>
        <div className="flex flex-col gap-2.5">
          {routes.map((route) => {
            const disabledReason = !eligibility.allowed
              ? ru.vehicles.dispatchTab.disabledNotAllowed
              : route.already_sent
                ? ru.vehicles.dispatchTab.disabledAlreadySent
                : undefined;

            return (
              <div
                key={route.id}
                className="rounded-md border border-ink/20 bg-bg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted">{route.id}</span>
                    <span className="text-sm font-semibold text-ink">{route.name}</span>
                    {route.already_sent ? (
                      <Badge variant="neutral" icon={<CheckCircle2 className="h-3 w-3" />}>
                        {ru.vehicles.dispatchTab.alreadySentBadge}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span>{route.start.name}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                    <span>{route.destination.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {ru.vehicles.dispatchTab.plannedMinutes}: {route.planned_minutes}
                    </span>
                  </div>
                </div>

                <div title={disabledReason}>
                  <Button
                    variant="accent"
                    size="sm"
                    disabled={
                      !eligibility.allowed || route.already_sent || dispatchMutation.isPending
                    }
                    onClick={() => {
                      setDispatchError(null);
                      setConfirmRoute(route);
                    }}
                    icon={<Send className="h-3.5 w-3.5" />}
                  >
                    {ru.vehicles.dispatchTab.sendButton}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-ink">{ru.vehicles.dispatchTab.journalTitle}</h3>
        {dispatchesQuery.isLoading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-muted">
            <Spinner size="sm" />
            <span>{ru.app.common.loading}</span>
          </div>
        ) : dispatchesQuery.isError ? (
          (() => {
            const mapped = mapApiError(dispatchesQuery.error);
            return (
              <ErrorState
                title={mapped.title}
                message={mapped.message}
                onRetry={mapped.canRetry ? () => void dispatchesQuery.refetch() : undefined}
              />
            );
          })()
        ) : sortedDispatches.length === 0 ? (
          <EmptyState title={ru.vehicles.dispatchTab.journalEmpty} />
        ) : (
          <div className="overflow-x-auto rounded-md border border-ink/20 bg-bg">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="border-b border-ink/15 bg-surface text-muted">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">
                    {ru.vehicles.dispatchTab.journalCols.route}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
                    {ru.vehicles.dispatchTab.journalCols.status}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
                    {ru.vehicles.dispatchTab.journalCols.externalId}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
                    {ru.vehicles.dispatchTab.journalCols.error}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
                    {ru.vehicles.dispatchTab.journalCols.createdAt}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
                    {ru.vehicles.dispatchTab.journalCols.updatedAt}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {sortedDispatches.map((entry) => (
                  <tr key={entry.dispatch_id} className="hover:bg-surface/60">
                    <td className="px-3 py-2.5 font-mono font-medium text-ink whitespace-nowrap">
                      {entry.route_id}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <DispatchStatusBadge status={entry.status} />
                    </td>
                    <td className="px-3 py-2.5 font-mono text-ink whitespace-nowrap">
                      {entry.external_dispatch_id ?? ru.app.common.notAvailable}
                    </td>
                    <td className="px-3 py-2.5 text-danger max-w-xs break-words">
                      {entry.error ?? ru.app.common.notAvailable}
                    </td>
                    <td className="px-3 py-2.5 text-muted tabular-nums whitespace-nowrap">
                      {formatDateTimeRu(entry.created_at)}
                    </td>
                    <td className="px-3 py-2.5 text-muted tabular-nums whitespace-nowrap">
                      {formatDateTimeRu(entry.updated_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(confirmRoute)}
        onClose={() => {
          if (!dispatchMutation.isPending) setConfirmRoute(null);
        }}
        title={ru.vehicles.dispatchTab.confirmModalTitle}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={dispatchMutation.isPending}
              onClick={() => setConfirmRoute(null)}
            >
              {ru.app.common.cancel}
            </Button>
            <Button
              variant="accent"
              loading={dispatchMutation.isPending}
              disabled={!confirmRoute || dispatchMutation.isPending}
              onClick={() => {
                if (confirmRoute && !dispatchMutation.isPending) {
                  dispatchMutation.mutate(confirmRoute.id);
                }
              }}
            >
              {ru.vehicles.dispatchTab.confirmSubmit}
            </Button>
          </>
        }
      >
        {confirmRoute ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-ink">{ru.vehicles.dispatchTab.confirmModalBody}</p>
            <dl className="rounded border border-ink/15 bg-surface p-3 text-xs flex flex-col gap-2">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">{ru.vehicles.dispatchTab.confirmModalVin}</dt>
                <dd className="font-mono font-semibold text-ink">{vin}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">{ru.vehicles.dispatchTab.confirmModalRoute}</dt>
                <dd className="font-semibold text-ink">
                  {confirmRoute.id} · {confirmRoute.name}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
