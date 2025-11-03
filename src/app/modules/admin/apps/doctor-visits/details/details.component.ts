import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormArray } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDrawerToggleResult } from '@angular/material/sidenav';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatChipsModule } from '@angular/material/chips';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { DoctorVisit, VisitType, getVisitTypeLabel } from 'app/models';
import { CommonModule, DatePipe } from '@angular/common';
import { DoctorVisitsService } from '../doctor-visits.service';

@Component({
    selector       : 'doctor-visit-details',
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
        MatChipsModule,
    ],
})
export class DoctorVisitDetailsComponent implements OnInit, OnDestroy
{
    visitForm: FormGroup;
    isNewVisit: boolean = true;
    isEditMode: boolean = false;
    isPreviewMode: boolean = false;
    selectedVisit: DoctorVisit | null = null;
    selectedFile: File | null = null;
    uploadProgress: number = 0;
    isUploading: boolean = false;
    useBase64: boolean = true; // Cambiar a false si tienes Storage habilitado
    private _unsubscribeAll: Subject<any> = new Subject<any>();

    visitTypes = [
        { value: VisitType.CONSULTATION, label: 'Consulta' },
        { value: VisitType.FOLLOW_UP, label: 'Seguimiento' },
        { value: VisitType.EMERGENCY, label: 'Urgencia' },
        { value: VisitType.SPECIALIST, label: 'Especialista' },
        { value: VisitType.GENERAL, label: 'General' },
    ];

    /**
     * Constructor
     */
    constructor(
        private _formBuilder: FormBuilder,
        private _changeDetectorRef: ChangeDetectorRef,
        private _router: Router,
        private _activatedRoute: ActivatedRoute,
        private _doctorVisitsService: DoctorVisitsService,
    )
    {
    }

    // -----------------------------------------------------------------------------------------------------
    // @ Lifecycle hooks
    // -----------------------------------------------------------------------------------------------------

    ngOnInit(): void
    {
        // Crear el formulario
        this.visitForm = this._formBuilder.group({
            visitDate      : [new Date(), [Validators.required]],
            visitType      : [VisitType.CONSULTATION, [Validators.required]],
            
            // Ubicación
            locationName   : ['', [Validators.required]],
            locationAddress: ['', [Validators.required]],
            locationCity   : [''],
            locationState  : [''],
            
            // Doctor
            doctorName     : [''],
            doctorSpecialty: [''],
            doctorLicense  : [''],
            
            // Consulta
            diagnosis      : [''],
            symptoms       : this._formBuilder.array([]),
            notes          : [''],
            
            // Medicamentos
            medications   : this._formBuilder.array([]),
        });

        // Verificar si hay un ID en la ruta
        const routeId = this._activatedRoute.snapshot.paramMap.get('id');
        
        if (routeId && routeId !== 'new')
        {
            // Cargar visita existente en modo preview
            this.loadVisit(routeId);
        }
        else
        {
            // Modo creación
            this.isNewVisit = true;
            this.isEditMode = true;
            this.isPreviewMode = false;
        }
    }

    ngOnDestroy(): void
    {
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
        return this._router.navigate(['./'], {relativeTo: this._activatedRoute.parent})
            .then(() => 'close' as MatDrawerToggleResult);
    }

    /**
     * Guardar la visita
     */
    async saveVisit(): Promise<void>
    {
        if (this.visitForm.invalid)
        {
            return;
        }

        const formValue = this.visitForm.value;

        // Preparar datos de ubicación
        const location: DoctorVisit['location'] = {
            name: formValue.locationName,
            address: formValue.locationAddress,
            city: formValue.locationCity || undefined,
            state: formValue.locationState || undefined,
        };

        // Preparar datos del doctor
        let doctor: DoctorVisit['doctor'] = undefined;
        if (formValue.doctorName)
        {
            doctor = {
                name: formValue.doctorName,
                specialty: formValue.doctorSpecialty || undefined,
                license: formValue.doctorLicense || undefined,
            };
        }

        // Preparar síntomas
        const symptoms = (this.visitForm.get('symptoms') as FormArray).value
            .filter((s: string) => s && s.trim() !== '');

        // Preparar medicamentos
        const medications = (this.visitForm.get('medications') as FormArray).value
            .filter((m: any) => m && m.name && m.name.trim() !== '');

        // Preparar los datos para guardar
        const visitData: Omit<DoctorVisit, 'id' | 'createdAt' | 'updatedAt'> = {
            userId: 'user1', // TODO: Obtener del servicio de autenticación
            visitDate: formValue.visitDate instanceof Date 
                ? formValue.visitDate 
                : new Date(formValue.visitDate),
            location: location,
            visitType: formValue.visitType,
            doctor: doctor,
            diagnosis: formValue.diagnosis || undefined,
            symptoms: symptoms.length > 0 ? symptoms : undefined,
            notes: formValue.notes || undefined,
            medications: medications.length > 0 ? medications : undefined,
        };

        try
        {
            let visitId: string;

            if (this.selectedVisit?.id)
            {
                // Actualizar visita existente
                await this._doctorVisitsService.updateVisit(
                    this.selectedVisit.id,
                    visitData
                );
                visitId = this.selectedVisit.id;
            }
            else
            {
                // Crear nueva visita
                visitId = await this._doctorVisitsService.createVisit(visitData);
            }

            // Si hay un archivo PDF seleccionado, procesarlo
            if (this.selectedFile && visitId)
            {
                if (this.useBase64)
                {
                    await this.savePrescriptionAsBase64(visitId);
                }
                else
                {
                    await this.uploadPrescription(visitId);
                }
            }

            // Cerrar el drawer
            this.closeDrawer();
        }
        catch (error)
        {
            console.error('Error al guardar la visita:', error);
        }
    }

    /**
     * Guardar PDF como base64 en Firestore
     */
    async savePrescriptionAsBase64(visitId: string): Promise<void>
    {
        if (!this.selectedFile)
        {
            return;
        }

        this.isUploading = true;
        this._changeDetectorRef.markForCheck();

        try
        {
            // Convertir PDF a base64
            const base64 = await this._doctorVisitsService.convertFileToBase64(this.selectedFile);

            // Actualizar la visita con el base64
            await this._doctorVisitsService.updateVisit(visitId, {
                prescriptionBase64: base64,
                prescriptionFileName: this.selectedFile.name,
            });

            this.isUploading = false;
            this.selectedFile = null;
            this._changeDetectorRef.markForCheck();
        }
        catch (error)
        {
            console.error('Error al guardar el PDF como base64:', error);
            if (error instanceof Error)
            {
                alert(error.message);
            }
            this.isUploading = false;
            this._changeDetectorRef.markForCheck();
        }
    }

    /**
     * Subir PDF de receta a Storage (solo si Storage está habilitado)
     */
    async uploadPrescription(visitId: string): Promise<void>
    {
        if (!this.selectedFile)
        {
            return;
        }

        this.isUploading = true;
        this._changeDetectorRef.markForCheck();

        try
        {
            const userId = 'user1'; // TODO: Obtener del servicio de autenticación
            const uploadResult = await this._doctorVisitsService.uploadPrescription(
                this.selectedFile,
                userId,
                visitId
            );

            // Actualizar la visita con la URL del PDF
            await this._doctorVisitsService.updateVisit(visitId, {
                prescriptionUrl: uploadResult.url,
                prescriptionFileName: uploadResult.fileName,
                prescriptionStoragePath: uploadResult.path,
            });

            this.isUploading = false;
            this.selectedFile = null;
            this._changeDetectorRef.markForCheck();
        }
        catch (error)
        {
            console.error('Error al subir el PDF:', error);
            this.isUploading = false;
            this._changeDetectorRef.markForCheck();
        }
    }

    /**
     * Manejar selección de archivo PDF
     */
    onFileSelected(event: Event): void
    {
        const input = event.target as HTMLInputElement;
        if (input.files && input.files.length > 0)
        {
            const file = input.files[0];
            if (file.type === 'application/pdf')
            {
                this.selectedFile = file;
                this._changeDetectorRef.markForCheck();
            }
            else
            {
                alert('Por favor selecciona un archivo PDF');
            }
        }
    }

    /**
     * Eliminar archivo seleccionado
     */
    removeSelectedFile(): void
    {
        this.selectedFile = null;
        this._changeDetectorRef.markForCheck();
    }

    /**
     * Cancelar y cerrar
     */
    cancel(): void
    {
        this.visitForm.reset();
        this.closeDrawer();
    }

    /**
     * Cargar visita por ID
     */
    loadVisit(id: string): void
    {
        this._doctorVisitsService.getVisitById(id)
            .pipe(takeUntil(this._unsubscribeAll))
            .subscribe({
                next: (visit) =>
                {
                    this.selectedVisit = visit;
                    this.isNewVisit = false;
                    this.isPreviewMode = true;
                    this.isEditMode = false;
                    
                    // Rellenar el formulario con los datos
                    this.visitForm.patchValue({
                        visitDate: visit.visitDate instanceof Date 
                            ? visit.visitDate 
                            : new Date(visit.visitDate),
                        visitType: visit.visitType,
                        locationName: visit.location.name,
                        locationAddress: visit.location.address,
                        locationCity: visit.location.city || '',
                        locationState: visit.location.state || '',
                        doctorName: visit.doctor?.name || '',
                        doctorSpecialty: visit.doctor?.specialty || '',
                        doctorLicense: visit.doctor?.license || '',
                        diagnosis: visit.diagnosis || '',
                        notes: visit.notes || '',
                    });

                    // Agregar síntomas al FormArray
                    const symptomsArray = this.visitForm.get('symptoms') as FormArray;
                    symptomsArray.clear();
                    if (visit.symptoms && visit.symptoms.length > 0)
                    {
                        visit.symptoms.forEach(symptom => {
                            symptomsArray.push(this._formBuilder.control(symptom));
                        });
                    }

                    // Agregar medicamentos al FormArray
                    const medicationsArray = this.visitForm.get('medications') as FormArray;
                    medicationsArray.clear();
                    if (visit.medications && visit.medications.length > 0)
                    {
                        visit.medications.forEach(med => {
                            medicationsArray.push(this._formBuilder.group({
                                name: [med.name],
                                dosage: [med.dosage],
                                frequency: [med.frequency],
                                duration: [med.duration],
                                notes: [med.notes || ''],
                            }));
                        });
                    }
                    
                    // Deshabilitar el formulario en modo preview
                    this.visitForm.disable();
                    
                    this._changeDetectorRef.markForCheck();
                },
                error: (error) =>
                {
                    console.error('Error al cargar la visita:', error);
                    this.closeDrawer();
                },
            });
    }

    /**
     * Cambiar a modo edición
     */
    editVisit(): void
    {
        this.isEditMode = true;
        this.isPreviewMode = false;
        this.visitForm.enable();
        this._changeDetectorRef.markForCheck();
    }

    /**
     * Obtener etiqueta del tipo de visita
     */
    getVisitTypeLabel(type: VisitType): string
    {
        return getVisitTypeLabel(type);
    }

    /**
     * Agregar síntoma
     */
    addSymptom(): void
    {
        const symptomsArray = this.visitForm.get('symptoms') as FormArray;
        symptomsArray.push(this._formBuilder.control(''));
    }

    /**
     * Eliminar síntoma
     */
    removeSymptom(index: number): void
    {
        const symptomsArray = this.visitForm.get('symptoms') as FormArray;
        symptomsArray.removeAt(index);
    }

    /**
     * Obtener síntomas FormArray
     */
    get symptomsArray(): FormArray
    {
        return this.visitForm.get('symptoms') as FormArray;
    }

    /**
     * Agregar medicamento
     */
    addMedication(): void
    {
        const medicationsArray = this.visitForm.get('medications') as FormArray;
        medicationsArray.push(this._formBuilder.group({
            name: [''],
            dosage: [''],
            frequency: [''],
            duration: [''],
            notes: [''],
        }));
    }

    /**
     * Eliminar medicamento
     */
    removeMedication(index: number): void
    {
        const medicationsArray = this.visitForm.get('medications') as FormArray;
        medicationsArray.removeAt(index);
    }

    /**
     * Obtener medicamentos FormArray
     */
    get medicationsArray(): FormArray
    {
        return this.visitForm.get('medications') as FormArray;
    }

    /**
     * Obtener el error del campo
     */
    getFieldError(fieldName: string): string
    {
        const field = this.visitForm.get(fieldName);
        
        if (field?.hasError('required'))
        {
            return 'Este campo es requerido';
        }
        
        return '';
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
}

