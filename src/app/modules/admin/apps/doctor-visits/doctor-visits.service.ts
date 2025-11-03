import { Injectable } from '@angular/core';
import { Firestore, collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, orderBy, Timestamp } from '@angular/fire/firestore';
import { Storage, ref, uploadBytes, getDownloadURL, deleteObject } from '@angular/fire/storage';
import { BehaviorSubject, Observable, map } from 'rxjs';
import { DoctorVisit, DoctorVisitFilters } from 'app/models';

@Injectable({providedIn: 'root'})
export class DoctorVisitsService
{
    private readonly COLLECTION_NAME = 'doctor-visits';
    private readonly STORAGE_PATH = 'prescriptions';

    private _visits: BehaviorSubject<DoctorVisit[] | null> = new BehaviorSubject<DoctorVisit[] | null>(null);

    /**
     * Constructor
     */
    constructor(
        private _firestore: Firestore,
        private _storage: Storage,
    )
    {
    }

    // -----------------------------------------------------------------------------------------------------
    // @ Accessors
    // -----------------------------------------------------------------------------------------------------

    /**
     * Getter para las visitas (observable)
     */
    get visits$(): Observable<DoctorVisit[]>
    {
        return this._visits.asObservable() as Observable<DoctorVisit[]>;
    }

    // -----------------------------------------------------------------------------------------------------
    // @ Public methods
    // -----------------------------------------------------------------------------------------------------

    /**
     * Obtener todas las visitas de un usuario
     */
    getVisits(userId?: string): Observable<DoctorVisit[]>
    {
        const visitsRef = collection(this._firestore, this.COLLECTION_NAME);
        let visitsQuery = query(visitsRef, orderBy('visitDate', 'desc'));

        return new Observable((observer) =>
        {
            const unsubscribe = onSnapshot(visitsQuery, (snapshot) =>
            {
                const visits: DoctorVisit[] = snapshot.docs.map((docSnapshot) =>
                {
                    const data = docSnapshot.data();
                    return this._convertFirestoreToDoctorVisit(docSnapshot.id, data);
                });

                // Filtrar por userId si se proporciona
                let filteredVisits = visits;
                if (userId)
                {
                    filteredVisits = visits.filter(v => v.userId === userId);
                }

                this._visits.next(filteredVisits);
                observer.next(filteredVisits);
            }, (error) =>
            {
                observer.error(error);
            });

            // Retornar función de limpieza
            return () => unsubscribe();
        });
    }

    /**
     * Obtener una visita por ID
     */
    getVisitById(id: string): Observable<DoctorVisit>
    {
        return this.visits$.pipe(
            map((visits) =>
            {
                const visit = visits.find(v => v.id === id);
                if (!visit)
                {
                    throw new Error('Visita no encontrada');
                }
                return visit;
            }),
        );
    }

    /**
     * Crear una nueva visita
     */
    async createVisit(visit: Omit<DoctorVisit, 'id' | 'createdAt' | 'updatedAt'>): Promise<string>
    {
        const visitsRef = collection(this._firestore, this.COLLECTION_NAME);

        // Preparar datos para Firestore
        const firestoreData: any = {
            userId: visit.userId,
            visitDate: this._convertToFirestoreTimestamp(visit.visitDate),
            location: visit.location,
            visitType: visit.visitType,
            createdAt: Timestamp.now(),
            updatedAt: Timestamp.now(),
        };

        // Agregar campos opcionales solo si tienen valor
        if (visit.doctor)
        {
            firestoreData.doctor = visit.doctor;
        }

        if (visit.diagnosis)
        {
            firestoreData.diagnosis = visit.diagnosis;
        }

        if (visit.symptoms && visit.symptoms.length > 0)
        {
            firestoreData.symptoms = visit.symptoms;
        }

        if (visit.notes)
        {
            firestoreData.notes = visit.notes;
        }

        if (visit.prescriptionUrl)
        {
            firestoreData.prescriptionUrl = visit.prescriptionUrl;
        }

        if (visit.prescriptionFileName)
        {
            firestoreData.prescriptionFileName = visit.prescriptionFileName;
        }

        if (visit.prescriptionStoragePath)
        {
            firestoreData.prescriptionStoragePath = visit.prescriptionStoragePath;
        }

        if (visit.prescriptionBase64)
        {
            firestoreData.prescriptionBase64 = visit.prescriptionBase64;
        }

        if (visit.medications && visit.medications.length > 0)
        {
            firestoreData.medications = visit.medications;
        }

        const docRef = await addDoc(visitsRef, firestoreData);

        // Recargar las visitas
        this.getVisits().subscribe();

        return docRef.id;
    }

    /**
     * Actualizar una visita existente
     */
    async updateVisit(id: string, visit: Partial<DoctorVisit>): Promise<void>
    {
        const visitRef = doc(this._firestore, this.COLLECTION_NAME, id);

        // Preparar datos para actualizar
        const updateData: any = {
            updatedAt: Timestamp.now(),
        };

        // Agregar campos solo si están definidos
        if (visit.userId !== undefined)
        {
            updateData.userId = visit.userId;
        }

        if (visit.visitDate !== undefined)
        {
            updateData.visitDate = this._convertToFirestoreTimestamp(visit.visitDate);
        }

        if (visit.location !== undefined)
        {
            updateData.location = visit.location;
        }

        if (visit.visitType !== undefined)
        {
            updateData.visitType = visit.visitType;
        }

        if (visit.doctor !== undefined)
        {
            updateData.doctor = visit.doctor;
        }

        if (visit.diagnosis !== undefined)
        {
            updateData.diagnosis = visit.diagnosis;
        }

        if (visit.symptoms !== undefined)
        {
            updateData.symptoms = visit.symptoms;
        }

        if (visit.notes !== undefined)
        {
            updateData.notes = visit.notes;
        }

        if (visit.prescriptionUrl !== undefined)
        {
            updateData.prescriptionUrl = visit.prescriptionUrl;
        }

        if (visit.prescriptionFileName !== undefined)
        {
            updateData.prescriptionFileName = visit.prescriptionFileName;
        }

        if (visit.prescriptionStoragePath !== undefined)
        {
            updateData.prescriptionStoragePath = visit.prescriptionStoragePath;
        }

        if (visit.prescriptionBase64 !== undefined)
        {
            updateData.prescriptionBase64 = visit.prescriptionBase64;
        }

        if (visit.medications !== undefined)
        {
            updateData.medications = visit.medications;
        }

        await updateDoc(visitRef, updateData);

        // Recargar las visitas
        this.getVisits().subscribe();
    }

    /**
     * Eliminar una visita
     */
    async deleteVisit(id: string, prescriptionStoragePath?: string): Promise<void>
    {
        // Si hay un PDF asociado, eliminarlo de Storage
        if (prescriptionStoragePath)
        {
            try
            {
                const storageRef = ref(this._storage, prescriptionStoragePath);
                await deleteObject(storageRef);
            }
            catch (error)
            {
                console.error('Error al eliminar PDF de Storage:', error);
                // Continuar con la eliminación de la visita aunque falle la del PDF
            }
        }

        const visitRef = doc(this._firestore, this.COLLECTION_NAME, id);
        await deleteDoc(visitRef);

        // Recargar las visitas
        this.getVisits().subscribe();
    }

    /**
     * Subir PDF de receta a Firebase Storage
     * NOTA: Requiere Firebase Storage habilitado
     */
    async uploadPrescription(
        file: File,
        userId: string,
        visitId: string
    ): Promise<{ url: string; path: string; fileName: string }>
    {
        const fileName = `receta_${Date.now()}_${file.name}`;
        const storagePath = `${this.STORAGE_PATH}/${userId}/${visitId}/${fileName}`;
        const storageRef = ref(this._storage, storagePath);

        // Subir el archivo
        await uploadBytes(storageRef, file);

        // Obtener la URL de descarga
        const downloadUrl = await getDownloadURL(storageRef);

        return {
            url: downloadUrl,
            path: storagePath,
            fileName: file.name,
        };
    }

    /**
     * Convertir PDF a base64 (alternativa cuando Storage no está disponible)
     * ⚠️ LIMITACIÓN: Firestore tiene límite de 1MB por documento
     */
    async convertFileToBase64(file: File): Promise<string>
    {
        return new Promise((resolve, reject) =>
        {
            // Verificar tamaño (máximo 1MB recomendado para Firestore)
            if (file.size > 1048576) // 1MB
            {
                reject(new Error('El archivo es demasiado grande. Máximo recomendado: 1MB'));
                return;
            }

            const reader = new FileReader();
            reader.onload = () =>
            {
                const base64 = reader.result as string;
                // Remover el prefijo "data:application/pdf;base64," si existe
                const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
                resolve(base64Data);
            };
            reader.onerror = (error) => reject(error);
            reader.readAsDataURL(file);
        });
    }

    /**
     * Convertir base64 a URL para descargar/visualizar
     * Usa Blob URL para mejor compatibilidad con navegadores
     */
    getBase64Url(base64: string, fileName: string): string
    {
        try
        {
            // Decodificar base64
            const byteCharacters = atob(base64);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++)
            {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const blob = new Blob([byteArray], {type: 'application/pdf'});
            
            // Crear Blob URL
            return URL.createObjectURL(blob);
        }
        catch (error)
        {
            console.error('Error al convertir base64 a URL:', error);
            // Fallback a data URL si hay error
            return `data:application/pdf;base64,${base64}`;
        }
    }

    /**
     * Abrir PDF en nueva ventana desde base64
     */
    openBase64PDF(base64: string, fileName: string): void
    {
        try
        {
            if (!base64 || base64.trim() === '')
            {
                console.error('Base64 está vacío');
                alert('No hay PDF disponible');
                return;
            }

            const url = this.getBase64Url(base64, fileName);
            
            if (!url)
            {
                console.error('No se pudo generar la URL');
                alert('Error al cargar el PDF');
                return;
            }

            // Abrir en nueva ventana
            const newWindow = window.open(url, '_blank');
            
            if (!newWindow)
            {
                // Si el navegador bloqueó la ventana, intentar descargar
                this.downloadBase64PDF(base64, fileName);
            }
        }
        catch (error)
        {
            console.error('Error al abrir PDF:', error);
            alert('Error al abrir el PDF. Intenta descargarlo.');
        }
    }

    /**
     * Descargar PDF desde base64
     */
    downloadBase64PDF(base64: string, fileName: string): void
    {
        const url = this.getBase64Url(base64, fileName);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    /**
     * Eliminar PDF de receta de Storage
     */
    async deletePrescription(storagePath: string): Promise<void>
    {
        const storageRef = ref(this._storage, storagePath);
        await deleteObject(storageRef);
    }

    // -----------------------------------------------------------------------------------------------------
    // @ Private methods
    // -----------------------------------------------------------------------------------------------------

    /**
     * Convertir Timestamp de Firestore a Date
     */
    private _convertFirestoreTimestampToDate(timestamp: any): Date
    {
        if (timestamp instanceof Date)
        {
            return timestamp;
        }

        if (timestamp?.toDate)
        {
            return timestamp.toDate();
        }

        if (timestamp?.seconds)
        {
            return new Date(timestamp.seconds * 1000);
        }

        return new Date(timestamp);
    }

    /**
     * Convertir Date a Timestamp de Firestore
     */
    private _convertToFirestoreTimestamp(date: Date | string): Timestamp
    {
        const dateObj = date instanceof Date ? date : new Date(date);
        return Timestamp.fromDate(dateObj);
    }

    /**
     * Convertir documento de Firestore a DoctorVisit
     */
    private _convertFirestoreToDoctorVisit(id: string, data: any): DoctorVisit
    {
        return {
            id,
            userId: data.userId || '',
            visitDate: this._convertFirestoreTimestampToDate(data.visitDate),
            location: data.location || { name: '', address: '' },
            visitType: data.visitType || 'general',
            doctor: data.doctor,
            diagnosis: data.diagnosis,
            symptoms: data.symptoms || [],
            notes: data.notes,
            prescriptionUrl: data.prescriptionUrl,
            prescriptionFileName: data.prescriptionFileName,
            prescriptionStoragePath: data.prescriptionStoragePath,
            prescriptionBase64: data.prescriptionBase64,
            medications: data.medications || [],
            createdAt: this._convertFirestoreTimestampToDate(data.createdAt),
            updatedAt: data.updatedAt ? this._convertFirestoreTimestampToDate(data.updatedAt) : undefined,
        };
    }
}

