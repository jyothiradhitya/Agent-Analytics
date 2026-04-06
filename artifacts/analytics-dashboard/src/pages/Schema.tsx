import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useGetConnectionStatus, useGetDatabaseSchema, TableSchema } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Database, Search, Key, Link as LinkIcon, DatabaseIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function Schema() {
  const [, setLocation] = useLocation();
  const { data: status, isLoading: statusLoading } = useGetConnectionStatus();
  
  const isConnected = !!status?.connected;
  
  const { data: schema, isLoading: schemaLoading } = useGetDatabaseSchema(undefined, { 
    query: { enabled: isConnected } 
  });

  const [search, setSearch] = useState("");
  const [selectedTable, setSelectedTable] = useState<TableSchema | null>(null);

  useEffect(() => {
    if (!statusLoading && !isConnected) {
      setLocation("/");
    }
  }, [status, statusLoading, setLocation]);

  useEffect(() => {
    if (schema?.tables && schema.tables.length > 0 && !selectedTable) {
      setSelectedTable(schema.tables[0]);
    }
  }, [schema, selectedTable]);

  if (statusLoading || !isConnected) return null;

  const filteredTables = schema?.tables?.filter(t => 
    t.name.toLowerCase().includes(search.toLowerCase())
  ) || [];

  return (
    <div className="min-h-screen bg-background flex flex-col h-[100dvh]">
      <div className="border-b px-6 py-4 bg-card shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-bold text-2xl tracking-tight flex items-center">
              <Database className="w-6 h-6 mr-2 text-primary" />
              Schema Explorer
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Explore your connected database schema, tables, and relationships.
            </p>
          </div>
          {schema && (
            <div className="flex gap-4">
              <div className="text-center px-4 border-r">
                <p className="text-2xl font-bold text-foreground">{schema.tables.length}</p>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Tables</p>
              </div>
              <div className="text-center px-4">
                <p className="text-2xl font-bold text-foreground">{schema.relationships?.length || 0}</p>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Relationships</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - Table List */}
        <div className="w-80 border-r bg-muted/10 flex flex-col shrink-0">
          <div className="p-4 border-b bg-card">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input 
                placeholder="Search tables..." 
                className="pl-9 bg-background"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <ScrollArea className="flex-1">
            <div className="p-3 space-y-1">
              {schemaLoading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full rounded-md" />
                ))
              ) : filteredTables.length > 0 ? (
                filteredTables.map((table) => (
                  <button
                    key={table.name}
                    onClick={() => setSelectedTable(table)}
                    className={`w-full text-left px-3 py-2 rounded-md transition-colors flex items-center justify-between ${
                      selectedTable?.name === table.name
                        ? "bg-primary/10 text-primary font-medium"
                        : "hover:bg-muted text-foreground/80"
                    }`}
                  >
                    <div className="flex items-center overflow-hidden">
                      <DatabaseIcon className={`w-4 h-4 mr-2 shrink-0 ${selectedTable?.name === table.name ? "text-primary" : "text-muted-foreground"}`} />
                      <span className="truncate">{table.name}</span>
                    </div>
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 min-w-0 font-normal shrink-0 ml-2">
                      {new Intl.NumberFormat('en-US', { notation: "compact" }).format(table.rowCount)}
                    </Badge>
                  </button>
                ))
              ) : (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  No tables found matching "{search}"
                </div>
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Right Content - Table Details */}
        <div className="flex-1 bg-background flex flex-col overflow-hidden">
          {selectedTable ? (
            <>
              <div className="p-6 border-b shrink-0 bg-card/50">
                <div className="flex items-center gap-3 mb-2">
                  <h2 className="text-xl font-bold">{selectedTable.name}</h2>
                  <Badge variant="outline" className="font-medium bg-background">
                    {selectedTable.rowCount.toLocaleString()} rows
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  Contains {selectedTable.columns.length} columns. Select columns to see more details.
                </p>
              </div>
              
              <ScrollArea className="flex-1 p-6">
                <Card className="border-border shadow-sm mb-6">
                  <CardHeader className="pb-3 border-b bg-muted/20">
                    <CardTitle className="text-base">Columns</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/10 hover:bg-muted/10">
                          <TableHead className="w-[30%]">Name</TableHead>
                          <TableHead className="w-[20%]">Type</TableHead>
                          <TableHead className="w-[15%]">Attributes</TableHead>
                          <TableHead>References</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedTable.columns.map((col) => (
                          <TableRow key={col.name}>
                            <TableCell className="font-medium text-foreground/90">
                              <div className="flex items-center">
                                {col.isPrimaryKey && <Key className="w-3.5 h-3.5 mr-2 text-amber-500 shrink-0" />}
                                {col.isForeignKey && <LinkIcon className="w-3.5 h-3.5 mr-2 text-blue-500 shrink-0" />}
                                {!col.isPrimaryKey && !col.isForeignKey && <div className="w-5.5 mr-2 shrink-0" />}
                                {col.name}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary" className="font-mono text-xs text-muted-foreground bg-muted/50">
                                {col.type}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-1.5 flex-wrap">
                                {col.isPrimaryKey && <Badge className="text-[10px] px-1.5 py-0 bg-amber-100 text-amber-800 hover:bg-amber-100 border-amber-200">PK</Badge>}
                                {col.isForeignKey && <Badge className="text-[10px] px-1.5 py-0 bg-blue-100 text-blue-800 hover:bg-blue-100 border-blue-200">FK</Badge>}
                                {col.nullable && <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-muted-foreground">Nullable</Badge>}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {col.references ? (
                                <div className="flex items-center">
                                  <LinkIcon className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
                                  <span className="font-mono text-xs px-1.5 py-0.5 bg-muted rounded">{col.references}</span>
                                </div>
                              ) : "-"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>

                {selectedTable.sampleData && selectedTable.sampleData.length > 0 && (
                  <Card className="border-border shadow-sm">
                    <CardHeader className="pb-3 border-b bg-muted/20">
                      <CardTitle className="text-base">Sample Data (Top 5 rows)</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0 overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/10 hover:bg-muted/10">
                            {selectedTable.columns.map(col => (
                              <TableHead key={col.name} className="whitespace-nowrap font-mono text-xs">
                                {col.name}
                              </TableHead>
                            ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {selectedTable.sampleData.map((row, i) => (
                            <TableRow key={i}>
                              {selectedTable.columns.map(col => {
                                const val = row[col.name];
                                let displayVal = String(val);
                                if (val === null) displayVal = "NULL";
                                if (typeof val === 'object' && val !== null) displayVal = JSON.stringify(val);
                                
                                return (
                                  <TableCell key={col.name} className="whitespace-nowrap max-w-[200px] truncate text-sm">
                                    <span className={val === null ? "text-muted-foreground/50 italic" : ""}>
                                      {displayVal}
                                    </span>
                                  </TableCell>
                                );
                              })}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                )}
              </ScrollArea>
            </>
          ) : schemaLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="flex flex-col items-center gap-4">
                <Database className="w-10 h-10 text-muted-foreground animate-pulse" />
                <p className="text-muted-foreground font-medium">Analyzing schema...</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              Select a table to view its schema
            </div>
          )}
        </div>
      </div>
    </div>
  );
}