
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
    const plans = await prisma.subscriptionPlan.findMany({
        orderBy: { monthlyPrice: 'asc' }
    })

    console.log('--- Current Plans in DB ---')
    plans.forEach(p => {
        console.log(`Plan: ${p.name} | Price: $${p.monthlyPrice} | Credits: ${p.creditsAllowed}`)
    })
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect())
