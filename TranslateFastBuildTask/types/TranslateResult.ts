export interface TranslateResult {
    success: boolean;
    referenceId?: string;
    totalTexts?: number;
    languages?: string[];
    translationJson?: any;
    message?: string;
}