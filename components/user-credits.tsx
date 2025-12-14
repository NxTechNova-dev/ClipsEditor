"use client"

import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { CreditCard, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { cn } from '@/lib/utils'

interface UserCreditsProps {
  className?: string
  collapsed?: boolean
}

interface CreditsData {
  totalCredits: number
  usedCredits: number
  remainingCredits: number
}

export function UserCredits({ className, collapsed = false }: UserCreditsProps) {
  const [credits, setCredits] = useState<CreditsData | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    fetchCredits()
  }, [])

  const fetchCredits = async () => {
    try {
      const response = await fetch('/api/user/credits')
      if (response.ok) {
        const data = await response.json()
        setCredits(data)
      } else {
        // Fallback data if endpoint doesn't exist yet
        setCredits({
          totalCredits: 100,
          usedCredits: 25,
          remainingCredits: 75,
          plan: 'pro' // Default fallback
        } as any)
      }
    } catch (error) {
      console.error('Error fetching credits:', error)
      // Fallback data
      setCredits({
        totalCredits: 100,
        usedCredits: 25,
        remainingCredits: 75,
        plan: 'pro'
      } as any)
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <Card className={cn("border-0 shadow-none bg-sidebar", className)}>
        <CardContent className="p-3">
          <div className="animate-pulse">
            <div className="h-4 bg-gray-200 rounded mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-3/4"></div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!credits) return null

  const usagePercentage = credits.totalCredits > 0 ? (credits.usedCredits / credits.totalCredits) * 100 : 0
  const isEnterprise = (credits as any).plan?.toLowerCase() === 'enterprise';

  if (collapsed) {
    return (
      <div className={cn("flex flex-col items-center p-2", className)}>
        <div className="relative w-8 h-8 mb-1">
          <CreditCard className="w-5 h-5 text-muted-foreground mx-auto" />
        </div>
        <div className="text-xs font-medium text-center">{credits.remainingCredits}</div>
      </div>
    )
  }

  return (
    <Card className={cn("border-0 shadow-none bg-sidebar", className)}>
      <CardContent className="p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">Credits</span>
          </div>
          {isEnterprise ? (
            <Link href="mailto:sales@editur.ai">
              <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-blue-400 hover:text-blue-300">
                Contact Sales
              </Button>
            </Link>
          ) : (
            <Link href="/dashboard/pricing">
              <Button variant="ghost" size="sm" className="h-6 px-2">
                <Plus className="w-3 h-3" />
              </Button>
            </Link>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Remaining</span>
            <span className="font-medium">{credits.remainingCredits}</span>
          </div>

          <div className="w-full bg-muted rounded-full h-2">
            <div
              className="bg-primary h-2 rounded-full transition-all duration-300"
              style={{ width: `${Math.max(100 - usagePercentage, 5)}%` }}
            />
          </div>

          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{credits.usedCredits} used</span>
            <span>{credits.totalCredits} total</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}