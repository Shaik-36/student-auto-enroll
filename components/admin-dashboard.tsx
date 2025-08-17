"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { Search, Users, Clock, CheckCircle, AlertCircle } from "lucide-react"
import { formatDate } from "@/lib/utils"

interface Applicant {
  uid: string
  firstName: string
  lastName: string
  postcode: string
  courseInterest: string
  createdAt: string
}

interface DashboardStats {
  total: number
  pending: number
  enrolled: number
  failed: number
}

export function AdminDashboard() {
  const [applicants, setApplicants] = useState<Applicant[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [sortBy, setSortBy] = useState("createdAt")
  const [sortOrder, setSortOrder] = useState("desc")
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [stats, setStats] = useState<DashboardStats>({ total: 0, pending: 0, enrolled: 0, failed: 0 })
  const router = useRouter()
  const { toast } = useToast()

  const fetchApplicants = async () => {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "12",
        search,
        sortBy,
        sortOrder,
      })

      const response = await fetch(`/api/applicants?${params}`)
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Failed to fetch applicants")
      }

      setApplicants(result.data.applicants)
      setTotalPages(result.data.pagination.pages)

      // Mock stats for now - would come from enrollment data in real implementation
      setStats({
        total: result.data.pagination.total,
        pending: Math.floor(result.data.pagination.total * 0.6),
        enrolled: Math.floor(result.data.pagination.total * 0.3),
        failed: Math.floor(result.data.pagination.total * 0.1),
      })
    } catch (error) {
      console.error("Fetch error:", error)
      toast({
        title: "Error",
        description: "Failed to load applicants",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchApplicants()
  }, [page, search, sortBy, sortOrder])

  const handleSearch = (value: string) => {
    setSearch(value)
    setPage(1)
  }

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc")
    } else {
      setSortBy(field)
      setSortOrder("desc")
    }
    setPage(1)
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="rounded-2xl animate-pulse">
              <CardContent className="p-6">
                <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                <div className="h-8 bg-muted rounded w-1/2"></div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card className="rounded-2xl animate-pulse">
          <CardContent className="p-6">
            <div className="h-64 bg-muted rounded"></div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Users className="h-4 w-4 text-blue-500" />
              <span className="text-sm font-medium text-muted-foreground">Total Applicants</span>
            </div>
            <div className="text-2xl font-bold mt-2">{stats.total}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Clock className="h-4 w-4 text-yellow-500" />
              <span className="text-sm font-medium text-muted-foreground">Pending</span>
            </div>
            <div className="text-2xl font-bold mt-2">{stats.pending}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span className="text-sm font-medium text-muted-foreground">Enrolled</span>
            </div>
            <div className="text-2xl font-bold mt-2">{stats.enrolled}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <AlertCircle className="h-4 w-4 text-red-500" />
              <span className="text-sm font-medium text-muted-foreground">Failed</span>
            </div>
            <div className="text-2xl font-bold mt-2">{stats.failed}</div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, postcode, or course..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                className="pl-10 rounded-lg"
              />
            </div>

            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-full md:w-48 rounded-lg">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="createdAt">Date Applied</SelectItem>
                <SelectItem value="firstName">First Name</SelectItem>
                <SelectItem value="lastName">Last Name</SelectItem>
                <SelectItem value="courseInterest">Course Interest</SelectItem>
              </SelectContent>
            </Select>

            <Button variant="outline" onClick={() => handleSort(sortBy)} className="rounded-lg">
              {sortOrder === "asc" ? "↑" : "↓"} {sortOrder === "asc" ? "Ascending" : "Descending"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Applicants Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {applicants.map((applicant) => (
          <Card
            key={applicant.uid}
            className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur hover:shadow-xl transition-all duration-200 cursor-pointer group"
            onClick={() => router.push(`/admin/${applicant.uid}`)}
          >
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg group-hover:text-primary transition-colors">
                    {applicant.firstName} {applicant.lastName}
                  </CardTitle>
                  <CardDescription className="text-sm">{applicant.postcode}</CardDescription>
                </div>
                <Badge variant="secondary" className="text-xs">
                  New
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Course Interest:</span>
                  <span className="font-medium">{applicant.courseInterest}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Applied:</span>
                  <span className="font-medium">{formatDate(new Date(applicant.createdAt))}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center space-x-2">
          <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)} className="rounded-lg">
            Previous
          </Button>

          <div className="flex items-center space-x-1">
            {[...Array(Math.min(5, totalPages))].map((_, i) => {
              const pageNum = Math.max(1, Math.min(totalPages - 4, page - 2)) + i
              return (
                <Button
                  key={pageNum}
                  variant={page === pageNum ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPage(pageNum)}
                  className="rounded-lg w-10"
                >
                  {pageNum}
                </Button>
              )
            })}
          </div>

          <Button
            variant="outline"
            disabled={page === totalPages}
            onClick={() => setPage(page + 1)}
            className="rounded-lg"
          >
            Next
          </Button>
        </div>
      )}
    </div>
  )
}
