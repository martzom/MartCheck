import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSidenavModule, MatDrawer } from '@angular/material/sidenav';
import { CommonModule, DatePipe, DOCUMENT } from '@angular/common';
import { Router, RouterOutlet, ActivatedRoute, NavigationEnd } from '@angular/router';
import { FuseMediaWatcherService } from '@fuse/services/media-watcher';
import { Subject, filter, fromEvent, takeUntil } from 'rxjs';
import { filter as rxFilter } from 'rxjs/operators';
import { PressureMeasurement, BloodPressureStatus, getBloodPressureStatusLabel } from 'app/models';
import { PressureMeasurementsService } from '../pressure-measurements.service';

@Component({
    selector       : 'pressure-measurements-list',
    templateUrl    : './list.component.html',
    styleUrls      : ['./list.component.scss'],
    standalone     : true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports        : [
        MatTableModule,
        MatPaginatorModule,
        MatButtonModule,
        MatIconModule,
        MatTooltipModule,
        MatSidenavModule,
        RouterOutlet,
        CommonModule,
        DatePipe,
    ],
})
export class PressureMeasurementsListComponent implements OnInit, AfterViewInit, OnDestroy
{
    @ViewChild('matDrawer', {static: true}) matDrawer: MatDrawer;
    @ViewChild(MatPaginator) paginator: MatPaginator;

    displayedColumns: string[] = ['date', 'systolic', 'diastolic', 'pulse', 'status', 'location', 'notes'];
    dataSource = new MatTableDataSource<PressureMeasurement>([]);
    drawerMode: 'side' | 'over' = 'over'; // Siempre overlay para que esté encima
    drawerOpened: boolean = false;
    private _unsubscribeAll: Subject<any> = new Subject<any>();

    /**
     * Constructor
     */
    constructor(
        private _activatedRoute: ActivatedRoute,
        private _changeDetectorRef: ChangeDetectorRef,
        @Inject(DOCUMENT) private _document: any,
        private _router: Router,
        private _fuseMediaWatcherService: FuseMediaWatcherService,
        private _pressureMeasurementsService: PressureMeasurementsService,
    )
    {
    }

    ngOnInit(): void
    {
        // Siempre usar modo 'over' para que el drawer esté encima
        this.drawerMode = 'over';

        // Cargar mediciones desde Firebase
        this._pressureMeasurementsService.measurements$
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe((measurements) =>
            {
                if (measurements)
                {
                    this.dataSource.data = measurements;
                    this._changeDetectorRef.markForCheck();
                }
            });

        // Cargar las mediciones iniciales
        this._pressureMeasurementsService.getMeasurements('user1').subscribe();

        // Listen for shortcuts
        fromEvent(this._document, 'keydown')
            .pipe(
                takeUntil(this._unsubscribeAll),
                filter<KeyboardEvent>(event =>
                    (event.ctrlKey === true || event.metaKey) // Ctrl or Cmd
                    && (event.key === 'n' || event.key === 'N'), // 'n' key
                ),
            )
            .subscribe(() =>
            {
                this.createMeasurement();
            });

        // Subscribe to route changes to open/close drawer
        this._router.events
            .pipe(
                rxFilter((event) => event instanceof NavigationEnd),
                takeUntil(this._unsubscribeAll),
            )
            .subscribe(() =>
            {
                // Check if we are on a child route (details or edit)
                const url = this._router.url;
                if (url.includes('/new') || (url.match(/\/([a-zA-Z0-9_-]+)$/) && !url.includes('/apps/pressure-measurements$')))
                {
                    this.drawerOpened = true;
                    setTimeout(() => {
                        if (!this.matDrawer.opened)
                        {
                            this.matDrawer.open();
                        }
                    });
                }
                else
                {
                    this.drawerOpened = false;
                    setTimeout(() => {
                        if (this.matDrawer.opened)
                        {
                            this.matDrawer.close();
                        }
                    });
                }

                // Mark for check
                this._changeDetectorRef.markForCheck();
            });

            // Check initial route state
            const currentUrl = this._router.url;
            if (currentUrl.includes('/new') || (currentUrl.match(/\/([a-zA-Z0-9_-]+)$/) && !currentUrl.endsWith('/apps/pressure-measurements')))
            {
                this.drawerOpened = true;
            }
    }

    ngAfterViewInit(): void
    {
        this.dataSource.paginator = this.paginator;
    }

    ngOnDestroy(): void
    {
        // Unsubscribe from all subscriptions
        this._unsubscribeAll.next(null);
        this._unsubscribeAll.complete();
    }

    /**
     * Obtener el label del estado de presión
     */
    getStatusLabel(status: BloodPressureStatus): string
    {
        return getBloodPressureStatusLabel(status);
    }

    /**
     * Obtener la clase CSS para el estado
     */
    getStatusClass(status: BloodPressureStatus): string
    {
        const classes: Record<BloodPressureStatus, string> = {
            [BloodPressureStatus.NORMAL]: 'status-normal',
            [BloodPressureStatus.ELEVATED]: 'status-elevated',
            [BloodPressureStatus.HIGH_STAGE_1]: 'status-high-1',
            [BloodPressureStatus.HIGH_STAGE_2]: 'status-high-2',
            [BloodPressureStatus.HYPERTENSIVE_CRISIS]: 'status-crisis',
            [BloodPressureStatus.LOW]: 'status-low',
        };
        
        return classes[status] || '';
    }

    /**
     * Obtener el label de la ubicación
     */
    getLocationLabel(location?: string): string
    {
        const labels: Record<string, string> = {
            home: 'Casa',
            clinic: 'Clínica',
            hospital: 'Hospital',
            other: 'Otro',
        };
        
        return labels[location || 'other'] || 'N/A';
    }

    /**
     * Crear nueva medición
     */
    createMeasurement(): void
    {
        // Navegar a la ruta de detalles
        this._router.navigate(['./', 'new'], {relativeTo: this._activatedRoute});

        // Mark for check
        this._changeDetectorRef.markForCheck();
    }

    /**
     * Ver medición (preview)
     */
    viewMeasurement(measurement: PressureMeasurement): void
    {
        if (measurement?.id)
        {
            this._router.navigate(['./', measurement.id], {relativeTo: this._activatedRoute});
            this._changeDetectorRef.markForCheck();
        }
    }

    /**
     * On backdrop clicked
     */
    onBackdropClicked(): void
    {
        // Go back to the list
        this._router.navigate(['./'], {relativeTo: this._activatedRoute});

        // Mark for check
        this._changeDetectorRef.markForCheck();
    }

    /**
     * On drawer closed
     */
    onDrawerClosed(): void
    {
        // If drawer closes and we're still on a child route, navigate back
        const url = this._router.url;
        if (url.includes('/new') || url.match(/\/[a-zA-Z0-9_-]+$/))
        {
            this._router.navigate(['./'], {relativeTo: this._activatedRoute});
        }

        this.drawerOpened = false;
        this._changeDetectorRef.markForCheck();
    }
}
