import { OAuth2Client } from "google-auth-library";
import { env } from "./env";

export interface VerifiedGoogleProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

export interface GoogleVerifier {
  verifyIdToken: (idToken: string) => Promise<VerifiedGoogleProfile>;
}

export function createGoogleVerifier(): GoogleVerifier {
  const client = new OAuth2Client(env.GOOGLE_CLIENT_ID);

  return {
    async verifyIdToken(idToken: string): Promise<VerifiedGoogleProfile> {
      if (!env.GOOGLE_CLIENT_ID) {
        throw new Error("Google sign-in is not configured on the server.");
      }
      const ticket = await client.verifyIdToken({
        idToken,
        audience: env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      if (!payload || !payload.sub || !payload.email) {
        throw new Error("Invalid Google token payload.");
      }
      if (!payload.email_verified) {
        throw new Error("Google email address is not verified.");
      }
      return {
        googleId: payload.sub,
        email: payload.email.toLowerCase(),
        emailVerified: true,
        name: payload.name,
      };
    },
  };
}
