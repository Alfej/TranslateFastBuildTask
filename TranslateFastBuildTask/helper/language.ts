import * as fs from 'fs';
import * as path from 'path';
import { Language } from '../interfaces/language';

export class LanguageHelper {
    private static readonly languages: Language[] = JSON.parse(
        fs.readFileSync(path.join(__dirname, 'language.json'), 'utf-8')
    );

    // Create a map for quick lookups (optional optimization)
    private static readonly languageMap: Map<string, string> = new Map(
        this.languages.map(item => [item.language.toLowerCase(), item.code])
    );

    static getLanguageCode(language: string): string {
        console.log(`Looking up language code for: ${language}`);
        
        // Case-insensitive lookup
        const languageCode = this.languageMap.get(language.toLowerCase());
        
        if (languageCode) {
            console.log(`Found language code: ${languageCode}`);
            return languageCode;
        }
        
        console.log(`Language code not found for: ${language}`);
        console.log(`Available languages: ${Array.from(this.languageMap.keys()).join(', ')}`);
        return '';
    }
}