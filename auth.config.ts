
import type { NextAuthConfig } from 'next-auth';
import { Role } from './lib/constants';

// Helper to normalize roles manually since we can't import the one from auth.ts
const normalizeRole = (role: any): Role => {
    if (!role) return Role.USER;
    if (typeof role === 'string') {
        return role.toUpperCase() === 'ADMIN' ? Role.ADMIN : Role.USER;
    }
    return role === Role.ADMIN ? Role.ADMIN : Role.USER;
};

export const authConfig = {
    pages: {
        signIn: '/login',
        error: '/auth-error',
    },
    session: {
        strategy: "jwt",
        maxAge: 30 * 24 * 60 * 60, // 30 days
        updateAge: 24 * 60 * 60, // 24 hours
    },
    callbacks: {
        authorized({ auth, request: { nextUrl } }) {
            const isLoggedIn = !!auth?.user;
            const path = nextUrl.pathname;
            const userRole = auth?.user?.role || Role.USER;

            const isAdminPath = path.startsWith('/admin');
            const isAuthPage = ['/login', '/sign-up'].includes(path);

            // Redirect authenticated users away from login/signup pages
            if (isAuthPage) {
                if (isLoggedIn) {
                    const role = normalizeRole(userRole);
                    if (role === Role.ADMIN) {
                        return Response.redirect(new URL('/admin/dashboard', nextUrl));
                    }
                    return Response.redirect(new URL('/dashboard/home', nextUrl));
                }
                return true;
            }

            // Admin protection
            if (isAdminPath) {
                const role = normalizeRole(userRole);
                if (role !== Role.ADMIN) {
                    return false; // Redirect to login (or unauthorized by middleware logic)
                }
            }

            return true;
        },
        jwt({ token, user, trigger, session }) {
            if (user) {
                token.sub = user.id;
                token.role = normalizeRole(user.role);
            }
            if (trigger === "update" && session) {
                if (session.user?.name) token.name = session.user.name;
                if (session.user?.email) token.email = session.user.email;
                if (session.user?.image) token.picture = session.user.image;
            }
            return token;
        },
        session({ session, token }) {
            if (session.user && token) {
                session.user.id = token.sub as string;
                session.user.role = normalizeRole(token.role);
            }
            return session;
        }
    },
    providers: [], // Providers configured in auth.ts
} satisfies NextAuthConfig;
