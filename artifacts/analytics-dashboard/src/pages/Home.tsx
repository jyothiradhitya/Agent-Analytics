import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useConnectDatabase, useGetConnectionStatus, DatabaseConnectionRequestType } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { DatabaseIcon, DatabaseZap } from "lucide-react";

const formSchema = z.object({
  type: z.enum(["postgresql", "mysql"]),
  host: z.string().min(1, "Host is required"),
  port: z.coerce.number().min(1, "Port is required"),
  database: z.string().min(1, "Database name is required"),
  username: z.string().min(1, "Username is required"),
  password: z.string(),
  ssl: z.boolean(),
});

export default function Home() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { data: status, isLoading: statusLoading } = useGetConnectionStatus();
  const connectMutation = useConnectDatabase();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: "postgresql",
      host: "localhost",
      port: 5432,
      database: "",
      username: "postgres",
      password: "",
      ssl: false,
    },
  });

  const dbType = form.watch("type");

  useEffect(() => {
    if (dbType === "postgresql") {
      form.setValue("port", 5432);
      form.setValue("username", "postgres");
    } else if (dbType === "mysql") {
      form.setValue("port", 3306);
      form.setValue("username", "root");
    }
  }, [dbType, form]);

  useEffect(() => {
    if (!statusLoading && status?.connected) {
      setLocation("/dashboard");
    }
  }, [status, statusLoading, setLocation]);

  function onSubmit(values: z.infer<typeof formSchema>) {
    connectMutation.mutate(
      { data: values as any },
      {
        onSuccess: (data) => {
          if (data.success) {
            toast({
              title: "Connected successfully",
              description: `Found ${data.tablesFound} tables in the database.`,
            });
            setLocation("/dashboard");
          } else {
            toast({
              title: "Connection failed",
              description: data.message,
              variant: "destructive",
            });
          }
        },
        onError: (error: any) => {
          toast({
            title: "Connection Error",
            description: error?.error || "Failed to connect to database",
            variant: "destructive",
          });
        },
      }
    );
  }

  if (statusLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><DatabaseIcon className="w-8 h-8 animate-pulse text-muted-foreground" /></div>;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center mb-4">
            <DatabaseZap className="w-6 h-6 text-primary" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Nexus Analytics</h1>
          <p className="text-muted-foreground mt-2 text-sm max-w-sm">
            Connect your database to automatically generate insights, KPI dashboards, and natural language analytics.
          </p>
        </div>

        <Card className="border-border shadow-md">
          <CardHeader>
            <CardTitle>Database Connection</CardTitle>
            <CardDescription>Enter your credentials to connect</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Database Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a database type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="postgresql">PostgreSQL</SelectItem>
                          <SelectItem value="mysql">MySQL</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="host"
                    render={({ field }) => (
                      <FormItem className="col-span-2">
                        <FormLabel>Host</FormLabel>
                        <FormControl>
                          <Input placeholder="localhost" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="port"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Port</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="database"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Database Name</FormLabel>
                      <FormControl>
                        <Input placeholder="analytics_db" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Username</FormLabel>
                        <FormControl>
                          <Input placeholder="postgres" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="ssl"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm mt-2">
                      <div className="space-y-0.5">
                        <FormLabel className="text-sm">Require SSL</FormLabel>
                        <CardDescription className="text-xs">
                          Enable for external connections
                        </CardDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <Button type="submit" className="w-full mt-6" disabled={connectMutation.isPending}>
                  {connectMutation.isPending ? "Connecting..." : "Connect"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}