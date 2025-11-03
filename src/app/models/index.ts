/**
 * Modelos del sistema de medición de presión arterial
 */

/**
 * Roles de usuario en el sistema
 */
export enum UserRole {
    ADMIN = 'admin',
    DOCTOR = 'doctor',
    PATIENT = 'patient',
    NURSE = 'nurse',
}

/**
 * Estado de la presión arterial basado en valores
 */
export enum BloodPressureStatus {
    NORMAL = 'normal',
    ELEVATED = 'elevated',
    HIGH_STAGE_1 = 'high_stage_1',
    HIGH_STAGE_2 = 'high_stage_2',
    HYPERTENSIVE_CRISIS = 'hypertensive_crisis',
    LOW = 'low',
}

/**
 * Modelo de Usuario del sistema
 */
export interface User {
    id: string;
    email: string;
    name: string;
    lastName?: string;
    avatar?: string;
    phone?: string;
    dateOfBirth?: Date | string;
    gender?: 'male' | 'female' | 'other';
    role: UserRole;
    isActive: boolean;
    createdAt: Date | string;
    updatedAt?: Date | string;
    // Información médica opcional
    medicalRecord?: {
        height?: number; // en cm
        weight?: number; // en kg
        bloodType?: string;
        allergies?: string[];
        chronicConditions?: string[];
    };
}

/**
 * Modelo de Medición de Presión Arterial
 */
export interface PressureMeasurement {
    id: string;
    userId: string; // ID del usuario que realizó la medición
    systolic: number; // Presión sistólica (máxima)
    diastolic: number; // Presión diastólica (mínima)
    pulse?: number; // Pulso cardiaco (latidos por minuto)
    status: BloodPressureStatus; // Estado calculado automáticamente
    measurementDate: Date | string; // Fecha y hora de la medición
    notes?: string; // Notas adicionales
    location?: 'home' | 'clinic' | 'hospital' | 'other'; // Dónde se realizó la medición
    device?: string; // Dispositivo utilizado (opcional)
    createdAt: Date | string; // Fecha de creación del registro
    updatedAt?: Date | string; // Fecha de última actualización
}

/**
 * Resumen de mediciones para un usuario
 */
export interface PressureSummary {
    userId: string;
    totalMeasurements: number;
    averageSystolic: number;
    averageDiastolic: number;
    averagePulse?: number;
    lastMeasurement?: PressureMeasurement;
    firstMeasurement?: PressureMeasurement;
    periodStart: Date | string;
    periodEnd: Date | string;
}

/**
 * Filtros para búsqueda de mediciones
 */
export interface PressureMeasurementFilters {
    userId?: string;
    startDate?: Date | string;
    endDate?: Date | string;
    status?: BloodPressureStatus;
    minSystolic?: number;
    maxSystolic?: number;
    minDiastolic?: number;
    maxDiastolic?: number;
}

/**
 * Configuración de alertas para valores de presión
 */
export interface PressureAlert {
    id: string;
    userId: string;
    enabled: boolean;
    alertOnHigh: boolean; // Alertar si está alta
    alertOnLow: boolean; // Alertar si está baja
    highThreshold?: {
        systolic: number;
        diastolic: number;
    };
    lowThreshold?: {
        systolic: number;
        diastolic: number;
    };
}

/**
 * Estadísticas de presión para gráficos y análisis
 */
export interface PressureStatistics {
    userId: string;
    period: 'day' | 'week' | 'month' | 'year' | 'custom';
    measurements: PressureMeasurement[];
    average: {
        systolic: number;
        diastolic: number;
        pulse?: number;
    };
    min: {
        systolic: number;
        diastolic: number;
        pulse?: number;
    };
    max: {
        systolic: number;
        diastolic: number;
        pulse?: number;
    };
    statusDistribution: Record<BloodPressureStatus, number>;
}

/**
 * Utilidad para calcular el estado de presión arterial
 * Basado en las guías de la AHA (American Heart Association)
 */
export function calculateBloodPressureStatus(
    systolic: number,
    diastolic: number
): BloodPressureStatus {
    if (systolic < 90 || diastolic < 60) {
        return BloodPressureStatus.LOW;
    }
    
    if (systolic >= 180 || diastolic >= 120) {
        return BloodPressureStatus.HYPERTENSIVE_CRISIS;
    }
    
    if (systolic >= 140 || diastolic >= 90) {
        return BloodPressureStatus.HIGH_STAGE_2;
    }
    
    if (systolic >= 130 || diastolic >= 80) {
        return BloodPressureStatus.HIGH_STAGE_1;
    }
    
    if (systolic >= 120 || diastolic >= 80) {
        return BloodPressureStatus.ELEVATED;
    }
    
    return BloodPressureStatus.NORMAL;
}

/**
 * Obtener el label descriptivo del estado de presión
 */
export function getBloodPressureStatusLabel(status: BloodPressureStatus): string {
    const labels: Record<BloodPressureStatus, string> = {
        [BloodPressureStatus.NORMAL]: 'Normal',
        [BloodPressureStatus.ELEVATED]: 'Elevada',
        [BloodPressureStatus.HIGH_STAGE_1]: 'Alta - Etapa 1',
        [BloodPressureStatus.HIGH_STAGE_2]: 'Alta - Etapa 2',
        [BloodPressureStatus.HYPERTENSIVE_CRISIS]: 'Crisis Hipertensiva',
        [BloodPressureStatus.LOW]: 'Baja',
    };
    
    return labels[status] || 'Desconocido';
}

/**
 * Tipo de visita al doctor
 */
export enum VisitType {
    CONSULTATION = 'consultation',
    FOLLOW_UP = 'follow_up',
    EMERGENCY = 'emergency',
    SPECIALIST = 'specialist',
    GENERAL = 'general',
}

/**
 * Modelo de Visita al Doctor
 * 
 * NOTA IMPORTANTE sobre PDFs:
 * Firestore NO almacena archivos binarios (como PDFs) directamente.
 * Para guardar PDFs:
 * 1. Sube el PDF a Firebase Storage
 * 2. Obtén la URL de descarga del archivo
 * 3. Guarda la URL en el campo 'prescriptionUrl' de este modelo
 * 
 * Ejemplo de uso:
 * - Subir PDF: use Firebase Storage uploadBytes() o uploadBytesResumable()
 * - Guardar URL: Guardar la URL retornada por Storage en prescriptionUrl
 */
export interface DoctorVisit {
    id: string;
    userId: string; // ID del usuario/patient
    visitDate: Date | string; // Fecha de la visita
    location: {
        name: string; // Nombre de la clínica/hospital
        address: string; // Dirección completa
        city?: string;
        state?: string;
        country?: string;
        coordinates?: {
            latitude: number;
            longitude: number;
        };
    };
    doctor?: {
        name: string;
        specialty?: string; // Especialidad del doctor
        license?: string; // Número de cédula profesional
        phone?: string;
        email?: string;
    };
    visitType: VisitType; // Tipo de visita
    diagnosis?: string; // Diagnóstico
    symptoms?: string[]; // Síntomas presentados
    notes?: string; // Notas adicionales de la consulta
    
    // Prescripción/Receta
    prescriptionUrl?: string; // URL del PDF de la receta en Firebase Storage
    prescriptionFileName?: string; // Nombre original del archivo PDF
    prescriptionStoragePath?: string; // Path completo en Storage (ej: 'prescriptions/userId/visitId/receta.pdf')
    prescriptionBase64?: string; // PDF como base64 (alternativa a Storage, límite ~1MB por documento)
    
    // Medicamentos prescritos (opcional, para facilitar búsqueda)
    medications?: {
        name: string;
        dosage: string; // Dosificación
        frequency: string; // Frecuencia de toma
        duration: string; // Duración del tratamiento
        notes?: string;
    }[];
    
    createdAt: Date | string; // Fecha de creación del registro
    updatedAt?: Date | string; // Fecha de última actualización
}

/**
 * Filtros para búsqueda de visitas al doctor
 */
export interface DoctorVisitFilters {
    userId?: string;
    startDate?: Date | string;
    endDate?: Date | string;
    visitType?: VisitType;
    doctorName?: string;
    location?: string;
}

/**
 * Resumen de visitas médicas para un usuario
 */
export interface DoctorVisitSummary {
    userId: string;
    totalVisits: number;
    lastVisit?: DoctorVisit;
    visitsByType: Record<VisitType, number>;
    periodStart: Date | string;
    periodEnd: Date | string;
}

/**
 * Obtener el label descriptivo del tipo de visita
 */
export function getVisitTypeLabel(type: VisitType): string {
    const labels: Record<VisitType, string> = {
        [VisitType.CONSULTATION]: 'Consulta',
        [VisitType.FOLLOW_UP]: 'Seguimiento',
        [VisitType.EMERGENCY]: 'Urgencia',
        [VisitType.SPECIALIST]: 'Especialista',
        [VisitType.GENERAL]: 'General',
    };
    
    return labels[type] || 'Desconocido';
}

