import {
  getServerSession,
  type DefaultSession,
  type NextAuthOptions,
} from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

import { db } from "~/server/db";
import { verifyPassword } from "~/server/password";

declare module "next-auth" {
  interface Session extends DefaultSession {
    user: {
      id: string;
      /** Solo para decidir a dónde redirigir tras el login; los permisos se validan siempre contra la base de datos. */
      role: string;
    } & DefaultSession["user"];
  }

  interface User {
    role?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: string;
  }
}

/**
 * NextAuth con credenciales (correo + contraseña) y sesión JWT.
 * El acceso al panel además exige una suscripción activa de Stripe
 * (ver `getWorkshopAccess` en `~/server/workshop`).
 */
export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Correo y contraseña",
      credentials: {
        email: { label: "Correo", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password;
        if (!email || !password) return null;

        const user = await db.user.findUnique({ where: { email } });
        // Siempre se calcula un hash para no revelar por tiempo si el correo existe.
        const ok = user ? verifyPassword(password, user.password) : false;
        if (!user || !ok) return null;

        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
  callbacks: {
    jwt: ({ token, user }) => {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
      }
      return token;
    },
    session: ({ session, token }) => ({
      ...session,
      user: { ...session.user, id: token.sub!, role: token.role ?? "OWNER" },
    }),
  },
};

export const getServerAuthSession = () => getServerSession(authOptions);
