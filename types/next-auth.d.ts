import { DefaultSession } from "next-auth"
import { Role } from "../lib/constants"

declare module "next-auth" {
  /**
   * Extend the built-in session types
   */
  interface Session {
    user: {
      id: string
      role: Role
      stripeCustomerId?: string | null
    } & DefaultSession["user"]
  }

  /**
   * Extend the built-in user types
   */
  interface User {
    role?: Role
    stripeCustomerId?: string | null
  }
}

declare module "next-auth/jwt" {
  /** Extend the built-in JWT types */
  interface JWT {
    role?: Role
  }
} 