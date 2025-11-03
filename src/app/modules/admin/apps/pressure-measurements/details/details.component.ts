import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDrawerToggleResult } from '@angular/material/sidenav';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { PressureMeasurement, BloodPressureStatus, calculateBloodPressureStatus, getBloodPressureStatusLabel } from 'app/models';
import { CommonModule, DatePipe } from '@angular/common';
import { PressureMeasurementsService } from '../pressure-measurements.service';

@Component({
    selector       : 'pressure-measurement-details',
    templateUrl    : './details.component.html',
    styleUrls      : ['./details.component.scss'],
    standalone     : true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports        : [
        CommonModule,
        DatePipe,
        ReactiveFormsModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        MatDatepickerModule,
        MatNativeDateModule,
        MatButtonModule,
        MatIconModule,
        MatTooltipModule,
    ],
})
export class PressureMeasurementDetailsComponent implements OnInit, OnDestroy
{
    measurementForm: FormGroup;
    isNewMeasurement: boolean = true;
    isEditMode: boolean = false;
    isPreviewMode: boolean = false;
    selectedMeasurement: PressureMeasurement | null = null;
    private _unsubscribeAll: Subject<any> = new Subject<any>();

    locations = [
        { value: 'home', label: 'Casa' },
        { value: 'clinic', label: 'Clínica' },
        { value: 'hospital', label: 'Hospital' },
        { value: 'other', label: 'Otro' },
    ];

    /**
     * Constructor
     */
    constructor(
        private _formBuilder: FormBuilder,
        private _changeDetectorRef: ChangeDetectorRef,
        private _router: Router,
        private _activatedRoute: ActivatedRoute,
        private _pressureMeasurementsService: PressureMeasurementsService,
    )
    {
    }

    // -----------------------------------------------------------------------------------------------------
    // @ Lifecycle hooks
    // -----------------------------------------------------------------------------------------------------

    ngOnInit(): void
    {
        // Crear el formulario
        this.measurementForm = this._formBuilder.group({
            systolic        : ['', [Validators.required, Validators.min(50), Validators.max(250)]],
            diastolic       : ['', [Validators.required, Validators.min(30), Validators.max(150)]],
            pulse           : ['', [Validators.min(40), Validators.max(200)]],
            measurementDate : [new Date(), [Validators.required]],
            location        : ['home'],
            notes           : [''],
            device          : [''],
        });

        // Suscribirse a cambios en systolic y diastolic para calcular el status
        this.measurementForm.get('systolic')?.valueChanges
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe(() => this.calculateStatus());

        this.measurementForm.get('diastolic')?.valueChanges
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe(() => this.calculateStatus());

        // Verificar si hay un ID en la ruta
        const routeId = this._activatedRoute.snapshot.paramMap.get('id');
        
        if (routeId && routeId !== 'new')
        {
            // Cargar medición existente en modo preview
            this.loadMeasurement(routeId);
        }
        else
        {
            // Modo creación
            this.isNewMeasurement = true;
            this.isEditMode = true;
            this.isPreviewMode = false;
        }
    }

    ngOnDestroy(): void
    {
        // Unsubscribe from all subscriptions
        this._unsubscribeAll.next(null);
        this._unsubscribeAll.complete();
    }

    // -----------------------------------------------------------------------------------------------------
    // @ Public methods
    // -----------------------------------------------------------------------------------------------------

    /**
     * Cerrar el drawer y navegar de vuelta a la lista
     */
    closeDrawer(): Promise<MatDrawerToggleResult>
    {
        // Navegar de vuelta a la lista
        // El componente de lista manejará el cierre del drawer
        return this._router.navigate(['./'], {relativeTo: this._activatedRoute.parent})
            .then(() => 'close' as MatDrawerToggleResult);
    }

    /**
     * Guardar la medición
     */
    async saveMeasurement(): Promise<void>
    {
        if (this.measurementForm.invalid)
        {
            return;
        }

        const formValue = this.measurementForm.value;
        const status = calculateBloodPressureStatus(formValue.systolic, formValue.diastolic);

        // Preparar los datos para guardar (sin id, createdAt, updatedAt)
        const measurementData = {
            userId: 'user1', // TODO: Obtener del servicio de autenticación
            systolic: formValue.systolic,
            diastolic: formValue.diastolic,
            pulse: formValue.pulse || undefined,
            status: status,
            measurementDate: formValue.measurementDate instanceof Date 
                ? formValue.measurementDate 
                : new Date(formValue.measurementDate),
            location: formValue.location,
            notes: formValue.notes || undefined,
            device: formValue.device || undefined,
        };

        try
        {
            if (this.selectedMeasurement?.id)
            {
                // Actualizar medición existente
                await this._pressureMeasurementsService.updateMeasurement(
                    this.selectedMeasurement.id,
                    measurementData
                );
            }
            else
            {
                // Crear nueva medición
                await this._pressureMeasurementsService.createMeasurement(measurementData);
            }

            // Cerrar el drawer
            this.closeDrawer();
        }
        catch (error)
        {
            console.error('Error al guardar la medición:', error);
            // Aquí podrías mostrar un mensaje de error al usuario
        }
    }

    /**
     * Cancelar y cerrar
     */
    cancel(): void
    {
        this.measurementForm.reset();
        this.closeDrawer();
    }

    /**
     * Calcular el estado de presión automáticamente
     */
    private calculateStatus(): void
    {
        const systolic = this.measurementForm.get('systolic')?.value;
        const diastolic = this.measurementForm.get('diastolic')?.value;

        if (systolic && diastolic)
        {
            const status = calculateBloodPressureStatus(systolic, diastolic);
            // Puedes mostrar el status en el formulario si quieres
            // console.log('Estado calculado:', status);
        }
    }


    /**
     * Obtener el error del campo
     */
    getFieldError(fieldName: string): string
    {
        const field = this.measurementForm.get(fieldName);
        
        if (field?.hasError('required'))
        {
            return 'Este campo es requerido';
        }
        
        if (field?.hasError('min'))
        {
            return `El valor mínimo es ${field.errors?.['min'].min}`;
        }
        
        if (field?.hasError('max'))
        {
            return `El valor máximo es ${field.errors?.['max'].max}`;
        }
        
        return '';
    }

    /**
     * Cargar medición por ID
     */
    loadMeasurement(id: string): void
    {
        this._pressureMeasurementsService.getMeasurementById(id)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: (measurement) =>
                {
                    this.selectedMeasurement = measurement;
                    this.isNewMeasurement = false;
                    this.isPreviewMode = true;
                    this.isEditMode = false;
                    
                    // Rellenar el formulario con los datos (aunque esté en modo preview)
                    this.measurementForm.patchValue({
                        systolic: measurement.systolic,
                        diastolic: measurement.diastolic,
                        pulse: measurement.pulse || '',
                        measurementDate: measurement.measurementDate instanceof Date 
                            ? measurement.measurementDate 
                            : new Date(measurement.measurementDate),
                        location: measurement.location,
                        notes: measurement.notes || '',
                        device: measurement.device || '',
                    });
                    
                    // Deshabilitar el formulario en modo preview
                    this.measurementForm.disable();
                    
                    this._changeDetectorRef.markForCheck();
                },
                error: (error) =>
                {
                    console.error('Error al cargar la medición:', error);
                    this.closeDrawer();
                },
            });
    }

    /**
     * Cambiar a modo edición
     */
    editMeasurement(): void
    {
        this.isEditMode = true;
        this.isPreviewMode = false;
        this.measurementForm.enable();
        this._changeDetectorRef.markForCheck();
    }

    /**
     * Obtener etiqueta del estado
     */
    getStatusLabel(status: BloodPressureStatus): string
    {
        return getBloodPressureStatusLabel(status);
    }

    /**
     * Obtener clase CSS para el estado
     */
    getStatusClass(status: BloodPressureStatus): string
    {
        const classes: Record<BloodPressureStatus, string> = {
            [BloodPressureStatus.NORMAL]: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
            [BloodPressureStatus.ELEVATED]: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
            [BloodPressureStatus.HIGH_STAGE_1]: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
            [BloodPressureStatus.HIGH_STAGE_2]: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
            [BloodPressureStatus.HYPERTENSIVE_CRISIS]: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
            [BloodPressureStatus.LOW]: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
        };
        return classes[status] || '';
    }

    /**
     * Obtener etiqueta de ubicación
     */
    getLocationLabel(location?: string): string
    {
        const locationObj = this.locations.find(loc => loc.value === location);
        return locationObj?.label || 'N/A';
    }
}

