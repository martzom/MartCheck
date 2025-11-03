import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSidenavModule, MatDrawer } from '@angular/material/sidenav';
import { CommonModule, DatePipe, DOCUMENT } from '@angular/common';
import { Router, RouterOutlet, ActivatedRoute, NavigationEnd } from '@angular/router';
import { Subject, filter, fromEvent, takeUntil } from 'rxjs';
import { filter as rxFilter } from 'rxjs/operators';
import { DoctorVisit, VisitType, getVisitTypeLabel } from 'app/models';
import { DoctorVisitsService } from '../doctor-visits.service';

@Component({
    selector       : 'doctor-visits-list',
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
export class DoctorVisitsListComponent implements OnInit, AfterViewInit, OnDestroy
{
    @ViewChild('matDrawer', {static: true}) matDrawer: MatDrawer;
    @ViewChild(MatPaginator) paginator: MatPaginator;

    displayedColumns: string[] = ['date', 'location', 'doctor', 'visitType', 'diagnosis', 'prescription'];
    dataSource = new MatTableDataSource<DoctorVisit>([]);
    drawerMode: 'side' | 'over' = 'over';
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
        private _doctorVisitsService: DoctorVisitsService,
    )
    {
    }

    ngOnInit(): void
    {
        this.drawerMode = 'over';

        // Cargar visitas desde Firebase
        this._doctorVisitsService.visits$
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe((visits) =>
            {
                if (visits)
                {
                    this.dataSource.data = visits;
                    this._changeDetectorRef.markForCheck();
                }
            });

        // Cargar las visitas iniciales
        this._doctorVisitsService.getVisits('user1').subscribe();

        // Listen for shortcuts
        fromEvent(this._document, 'keydown')
            .pipe(
                takeUntil(this._unsubscribeAll),
                filter<KeyboardEvent>(event =>
                    (event.ctrlKey === true || event.metaKey)
                    && (event.key === 'n' || event.key === 'N'),
                ),
            )
            .subscribe(() =>
            {
                this.createVisit();
            });

        // Subscribe to route changes to open/close drawer
        this._router.events
            .pipe(
                rxFilter((event) => event instanceof NavigationEnd),
                takeUntil(this._unsubscribeAll),
            )
            .subscribe(() =>
            {
                const url = this._router.url;
                if (url.includes('/new') || (url.match(/\/([a-zA-Z0-9_-]+)$/) && !url.includes('/apps/doctor-visits$')))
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

                this._changeDetectorRef.markForCheck();
            });

        // Check initial route state
        const currentUrl = this._router.url;
        if (currentUrl.includes('/new') || (currentUrl.match(/\/([a-zA-Z0-9_-]+)$/) && !currentUrl.endsWith('/apps/doctor-visits')))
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
        this._unsubscribeAll.next(null);
        this._unsubscribeAll.complete();
    }

    /**
     * Obtener etiqueta del tipo de visita
     */
    getVisitTypeLabel(type: VisitType): string
    {
        return getVisitTypeLabel(type);
    }

    /**
     * Obtener URL desde base64 para mostrar PDF
     */
    getBase64Url(base64: string, fileName: string): string
    {
        return this._doctorVisitsService.getBase64Url(base64, fileName);
    }

    /**
     * Abrir PDF en nueva ventana
     */
    openPDF(base64: string, fileName: string): void
    {
        this._doctorVisitsService.openBase64PDF(base64, fileName);
    }

    /**
     * Crear nueva visita
     */
    createVisit(): void
    {
        this._router.navigate(['./', 'new'], {relativeTo: this._activatedRoute});
        this._changeDetectorRef.markForCheck();
    }

    /**
     * Ver visita (preview)
     */
    viewVisit(visit: DoctorVisit): void
    {
        if (visit?.id)
        {
            this._router.navigate(['./', visit.id], {relativeTo: this._activatedRoute});
            this._changeDetectorRef.markForCheck();
        }
    }

    /**
     * On backdrop clicked
     */
    onBackdropClicked(): void
    {
        this._router.navigate(['./'], {relativeTo: this._activatedRoute});
        this._changeDetectorRef.markForCheck();
    }

    /**
     * On drawer closed
     */
    onDrawerClosed(): void
    {
        const url = this._router.url;
        if (url.includes('/new') || url.match(/\/[a-zA-Z0-9_-]+$/))
        {
            this._router.navigate(['./'], {relativeTo: this._activatedRoute});
        }

        this.drawerOpened = false;
        this._changeDetectorRef.markForCheck();
    }
}

