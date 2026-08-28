'use client';

import React, { createContext, useContext, ReactNode } from 'react';

// Create context for the dictionary
export type Dictionary = typeof import('../../locales/en.json');
const TranslationContext = createContext<Dictionary | null>(null);

export function TranslationProvider({ 
  children, 
  dictionary 
}: { 
  children: ReactNode; 
  dictionary: Dictionary; 
}) {
  return (
    <TranslationContext.Provider value={dictionary}>
      {children}
    </TranslationContext.Provider>
  );
}

// Custom hook to use translations easily inside Client Components
export function useTranslation() {
  const dictionary = useContext(TranslationContext);
  if (!dictionary) {
    throw new Error('useTranslation must be used within a TranslationProvider');
  }
  return dictionary;
}
