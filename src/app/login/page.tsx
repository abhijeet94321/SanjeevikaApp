import { LoginForm } from "@/components/login-form";
import { Logo } from "@/components/logo";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
            <Logo />
        </div>
        <LoginForm />
        <p className="mt-4 text-center text-sm text-muted-foreground">
            Hint: Use password 'password' for all users.
            <br/>
            Admin: admin@sanjeevika.com
            <br/>
            Reps: rep-north@sanjeevika.com, etc.
        </p>
      </div>
    </div>
  );
}
