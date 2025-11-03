# Instrucciones para Configurar Firebase Security Rules

## 🔐 Firestore Security Rules

### Para Desarrollo (Desarrollo Local)
1. Ve a [Firebase Console](https://console.firebase.google.com/)
2. Selecciona tu proyecto: **martcheck-3d560**
3. Ve a **Firestore Database** → **Rules**
4. Copia y pega el contenido de `firestore-rules-dev.txt`
5. Haz clic en **Publish**

### Para Producción
⚠️ **IMPORTANTE**: Usa `firestore-rules-production.txt` solo cuando tengas autenticación configurada.

## 📁 Firebase Storage Rules

### Para Desarrollo (Desarrollo Local)
1. Ve a [Firebase Console](https://console.firebase.google.com/)
2. Selecciona tu proyecto: **martcheck-3d560**
3. Ve a **Storage** → **Rules**
4. Copia y pega el contenido de `storage-rules-dev.txt`
5. Haz clic en **Publish**

### Para Producción
⚠️ **IMPORTANTE**: Usa `storage-rules-production.txt` solo cuando tengas autenticación configurada.

## 📝 Notas Importantes

- Las reglas de desarrollo (`-dev.txt`) permiten acceso completo sin autenticación. **Solo úsalas durante desarrollo local**.
- Las reglas de producción (`-production.txt`) requieren autenticación y verifican que el usuario sea el dueño de los datos.
- Después de actualizar las reglas, espera unos segundos para que se propaguen.

## 🔍 Colecciones y Rutas Configuradas

### Firestore Collections:
- `pressure-measurements` - Mediciones de presión arterial
- `doctor-visits` - Visitas al doctor

### Storage Paths:
- `prescriptions/{userId}/{visitId}/{fileName}` - PDFs de recetas médicas

## ⚡ Solución Rápida (Desarrollo)

Si solo necesitas que funcione ahora en desarrollo, copia esto en **Firestore Rules**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /pressure-measurements/{document=**} {
      allow read, write: if true;
    }
    match /doctor-visits/{document=**} {
      allow read, write: if true;
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

Y esto en **Storage Rules**:

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /prescriptions/{userId}/{visitId}/{fileName} {
      allow read, write: if true;
    }
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

