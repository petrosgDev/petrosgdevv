import firebaseConfig from '../../firebase-applet-config.json';

/**
 * Zero-dependency configuration check so client shells (e.g. PortfolioContext)
 * can determine whether Firebase is enabled without eagerly bundling firebase/app,
 * firebase/auth, or firebase/firestore into the initial page chunk.
 */
export function isFirebaseConfigured(): boolean {
  return (
    Boolean(firebaseConfig?.apiKey) &&
    firebaseConfig.apiKey !== 'mock-api-key' &&
    Boolean(firebaseConfig?.projectId) &&
    firebaseConfig.projectId !== 'petros-portfolio-mock'
  );
}
