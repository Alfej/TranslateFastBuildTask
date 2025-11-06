import axios from 'axios';
import { URLFactory } from '../factories/URLFactory';
import { AuthResult } from '../types/AuthResult';

export class AuthService {
    private baseUrl: string;

    constructor() {
        this.baseUrl = URLFactory.getBaseUrl();
    }

    async login(email: string, password: string): Promise<AuthResult> {
        try {
            const loginUrl = URLFactory.getLoginUrl();
            
            console.log(`Attempting to log in user: ${email} at ${loginUrl}`);
            const response = await axios.post(loginUrl, {
                "email": email,
                "password": password
            });

            console.log('Login response:', response.data);
            if (response.data && response.data.accessToken) {
                return {
                    success: true,
                    accessToken: response.data.accessToken,
                    refreshToken: response.data.refreshToken,
                    firstName: response.data.firstName,
                    lastName: response.data.lastName
                };
            }

            return {
                success: false,
                error: 'Invalid response from login API'
            };

        } catch (error: any) {
            console.error('Login error:', error.message);
            return {
                success: false,
                error: error.response?.data?.message || error.message
            };
        }
    }
}