import { Injectable } from '@angular/core';
import { Firestore, collection, collectionData, addDoc, doc, updateDoc, deleteDoc, query, orderBy, where, Timestamp } from '@angular/fire/firestore';
import { PressureMeasurement } from 'app/models';
import { BehaviorSubject, Observable, map } from 'rxjs';

@Injectable({providedIn: 'root'})
export class PressureMeasurementsService
{
    private readonly COLLECTION_NAME = 'pressure-measurements';
    
    // Private
    private _measurements: BehaviorSubject<PressureMeasurement[] | null> = new BehaviorSubject(null);
    private _measurement: BehaviorSubject<PressureMeasurement | null> = new BehaviorSubject(null);

    /**
     * Constructor
     */
    constructor(private _firestore: Firestore)
    {
        // Cargar mediciones al inicializar
        this.getMeasurements().subscribe();
    }

    // -----------------------------------------------------------------------------------------------------
    // @ Accessors
    // -----------------------------------------------------------------------------------------------------

    /**
     * Getter for measurements
     */
    get measurements$(): Observable<PressureMeasurement[]>
    {
        return this._measurements.asObservable();
    }

    /**
     * Getter for measurement
     */
    get measurement$(): Observable<PressureMeasurement>
    {
        return this._measurement.asObservable();
    }

    // -----------------------------------------------------------------------------------------------------
    // @ Public methods
    // -----------------------------------------------------------------------------------------------------

    /**
     * Obtener todas las mediciones
     */
    getMeasurements(userId?: string): Observable<PressureMeasurement[]>
    {
        const measurementsRef = collection(this._firestore, this.COLLECTION_NAME);
        
        // Construir query
        let q = query(measurementsRef, orderBy('measurementDate', 'desc'));
        
        if (userId)
        {
            q = query(measurementsRef, where('userId', '==', userId), orderBy('measurementDate', 'desc'));
        }

        return collectionData(q, { idField: 'id' }).pipe(
            map((data: any[]) =>
            {
                // Convertir los datos de Firestore al formato de nuestra interfaz
                const measurements: PressureMeasurement[] = data.map((item) => this._mapFirestoreData(item));
                
                // Actualizar el BehaviorSubject
                this._measurements.next(measurements);
                
                return measurements;
            }),
        );
    }

    /**
     * Obtener una medición por ID
     */
    getMeasurementById(id: string): Observable<PressureMeasurement>
    {
        // Por ahora, buscar en las mediciones cargadas
        return this.measurements$.pipe(
            map((measurements) =>
            {
                const measurement = measurements.find(m => m.id === id);
                if (measurement)
                {
                    this._measurement.next(measurement);
                    return measurement;
                }
                throw new Error('Medición no encontrada');
            }),
        );
    }

    /**
     * Crear una nueva medición
     */
    async createMeasurement(measurement: Omit<PressureMeasurement, 'id' | 'createdAt' | 'updatedAt'>): Promise<string>
    {
        const measurementsRef = collection(this._firestore, this.COLLECTION_NAME);
        
        // Preparar datos para Firestore
        const firestoreData = {
            userId: measurement.userId,
            systolic: measurement.systolic,
            diastolic: measurement.diastolic,
            status: measurement.status,
            measurementDate: this._convertToFirestoreTimestamp(measurement.measurementDate),
            location: measurement.location || 'home',
            createdAt: Timestamp.now(),
            updatedAt: Timestamp.now(),
        };

        // Solo agregar campos opcionales si tienen valor
        if (measurement.pulse !== undefined && measurement.pulse !== null)
        {
            firestoreData['pulse'] = measurement.pulse;
        }

        if (measurement.notes !== undefined && measurement.notes !== null && measurement.notes !== '')
        {
            firestoreData['notes'] = measurement.notes;
        }

        if (measurement.device !== undefined && measurement.device !== null && measurement.device !== '')
        {
            firestoreData['device'] = measurement.device;
        }

        const docRef = await addDoc(measurementsRef, firestoreData);
        
        // Recargar las mediciones
        this.getMeasurements().subscribe();
        
        return docRef.id;
    }

    /**
     * Actualizar una medición existente
     */
    async updateMeasurement(id: string, measurement: Partial<PressureMeasurement>): Promise<void>
    {
        const measurementRef = doc(this._firestore, this.COLLECTION_NAME, id);
        
        // Preparar datos para Firestore (solo incluir campos definidos)
        const updateData: any = {
            updatedAt: Timestamp.now(),
        };

        // Agregar campos solo si están definidos y no son undefined
        if (measurement.userId !== undefined)
        {
            updateData.userId = measurement.userId;
        }

        if (measurement.systolic !== undefined)
        {
            updateData.systolic = measurement.systolic;
        }

        if (measurement.diastolic !== undefined)
        {
            updateData.diastolic = measurement.diastolic;
        }

        if (measurement.status !== undefined)
        {
            updateData.status = measurement.status;
        }

        if (measurement.measurementDate !== undefined)
        {
            updateData.measurementDate = this._convertToFirestoreTimestamp(measurement.measurementDate);
        }

        if (measurement.location !== undefined)
        {
            updateData.location = measurement.location;
        }

        if (measurement.pulse !== undefined && measurement.pulse !== null)
        {
            updateData.pulse = measurement.pulse;
        }

        if (measurement.notes !== undefined && measurement.notes !== null && measurement.notes !== '')
        {
            updateData.notes = measurement.notes;
        }
        else if (measurement.notes === '')
        {
            // Si se envía un string vacío, eliminamos el campo
            updateData.notes = null;
        }

        if (measurement.device !== undefined && measurement.device !== null && measurement.device !== '')
        {
            updateData.device = measurement.device;
        }
        else if (measurement.device === '')
        {
            // Si se envía un string vacío, eliminamos el campo
            updateData.device = null;
        }

        await updateDoc(measurementRef, updateData);
        
        // Recargar las mediciones
        this.getMeasurements().subscribe();
    }

    /**
     * Eliminar una medición
     */
    async deleteMeasurement(id: string): Promise<void>
    {
        const measurementRef = doc(this._firestore, this.COLLECTION_NAME, id);
        await deleteDoc(measurementRef);
        
        // Recargar las mediciones
        this.getMeasurements().subscribe();
    }

    // -----------------------------------------------------------------------------------------------------
    // @ Private methods
    // -----------------------------------------------------------------------------------------------------

    /**
     * Mapear datos de Firestore al modelo PressureMeasurement
     */
    private _mapFirestoreData(data: any): PressureMeasurement
    {
        return {
            id: data.id,
            userId: data.userId,
            systolic: data.systolic,
            diastolic: data.diastolic,
            pulse: data.pulse,
            status: data.status,
            measurementDate: this._convertFromFirestoreTimestamp(data.measurementDate),
            notes: data.notes,
            location: data.location,
            device: data.device,
            createdAt: this._convertFromFirestoreTimestamp(data.createdAt),
            updatedAt: data.updatedAt ? this._convertFromFirestoreTimestamp(data.updatedAt) : undefined,
        };
    }

    /**
     * Convertir fecha a Timestamp de Firestore
     */
    private _convertToFirestoreTimestamp(date: Date | string): Timestamp
    {
        if (date instanceof Date)
        {
            return Timestamp.fromDate(date);
        }
        return Timestamp.fromDate(new Date(date));
    }

    /**
     * Convertir Timestamp de Firestore a Date
     */
    private _convertFromFirestoreTimestamp(timestamp: any): Date
    {
        if (!timestamp)
        {
            return new Date();
        }
        
        if (timestamp.toDate)
        {
            return timestamp.toDate();
        }
        
        if (timestamp.seconds)
        {
            return new Date(timestamp.seconds * 1000);
        }
        
        return new Date(timestamp);
    }
}

