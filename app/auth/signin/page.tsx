import { Navigation } from "@/components/navigation"
import { SignInForm } from "@/components/signin-form"

export default function SignInPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20">
      <Navigation />

      <main className="container mx-auto max-w-md px-4 py-16">
        <div className="text-center space-y-4 mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Admin Sign In</h1>
          <p className="text-muted-foreground">Access the admin dashboard</p>
        </div>

        <SignInForm />
      </main>
    </div>
  )
}
