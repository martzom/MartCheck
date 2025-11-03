#!/bin/bash

# Script para limpiar archivos del staging de Git que deberían estar en .gitignore

echo "🧹 Limpiando archivos del staging de Git..."

# Remover node_modules si está siendo trackeado
git rm -r --cached node_modules 2>/dev/null || true

# Remover archivos de cache de Angular
git rm -r --cached .angular 2>/dev/null || true

# Remover dist si existe
git rm -r --cached dist 2>/dev/null || true

# Remover archivos de Firebase
git rm -r --cached .firebase 2>/dev/null || true

# Remover archivos de build
git rm -r --cached build 2>/dev/null || true

# Remover archivos de coverage
git rm -r --cached coverage 2>/dev/null || true

# Remover archivos .DS_Store
find . -name .DS_Store -exec git rm --cached {} \; 2>/dev/null || true

echo "✅ Limpieza completada. Ahora puedes hacer git add .gitignore y commit."
echo ""
echo "Para verificar qué archivos están siendo ignorados ahora:"
echo "  git status"

