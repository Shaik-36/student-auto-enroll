import Link from "next/link"
import { Button } from "@/components/ui/button"

export function Navigation() {
  return (
    <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto max-w-6xl px-4">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center space-x-8">
            <Link href="/" className="flex items-center space-x-2">
              <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-sm">FC</span>
              </div>
              <span className="font-semibold text-lg">FreeCourses</span>
            </Link>

            <div className="hidden md:flex items-center space-x-6">
              <Link href="/apply" className="text-sm font-medium hover:text-primary transition-colors">
                Apply Now
              </Link>
              <Link href="/about" className="text-sm font-medium hover:text-primary transition-colors">
                About
              </Link>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <Button asChild variant="outline" size="sm">
              <Link href="/admin">Admin Portal</Link>
            </Button>
          </div>
        </div>
      </div>
    </nav>
  )
}
