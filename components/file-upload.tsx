"use client"

import type React from "react"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { Upload, Loader2, CheckCircle, X } from "lucide-react"

interface FileUploadProps {
  label: string
  accept: string
  maxSize: number
  onUpload: (key: string) => void
}

export function FileUpload({ label, accept, maxSize, onUpload }: FileUploadProps) {
  const [isUploading, setIsUploading] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setError(null)

    // Validate file size
    if (file.size > maxSize) {
      setError(`File size must be less than ${formatFileSize(maxSize)}`)
      return
    }

    // Validate file type
    const acceptedTypes = accept.split(",").map((type) => type.trim())
    const isValidType = acceptedTypes.some((type) => {
      if (type.endsWith("/*")) {
        return file.type.startsWith(type.slice(0, -1))
      }
      return file.type === type
    })

    if (!isValidType) {
      setError(`File type not supported. Accepted types: ${accept}`)
      return
    }

    setIsUploading(true)

    try {
      // Get presigned URL
      const presignResponse = await fetch("/api/uploads/presign", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          size: file.size,
        }),
      })

      if (!presignResponse.ok) {
        throw new Error("Failed to get upload URL")
      }

      const { url, key } = await presignResponse.json()

      // Upload file to S3
      const uploadResponse = await fetch(url, {
        method: "PUT",
        body: file,
        headers: {
          "Content-Type": file.type,
        },
      })

      if (!uploadResponse.ok) {
        throw new Error("Failed to upload file")
      }

      setUploadedFile(file.name)
      onUpload(key)
      toast({
        title: "Upload Successful",
        description: `${file.name} has been uploaded successfully.`,
      })
    } catch (error) {
      console.error("Upload error:", error)
      setError(error instanceof Error ? error.message : "Upload failed")
      toast({
        title: "Upload Failed",
        description: "Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsUploading(false)
    }
  }

  const handleRemove = () => {
    setUploadedFile(null)
    setError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  return (
    <Card className="rounded-xl border-dashed border-2 border-muted-foreground/25 hover:border-muted-foreground/50 transition-colors">
      <CardContent className="p-4">
        <div className="space-y-3">
          <Label className="text-sm font-medium">{label}</Label>

          {uploadedFile ? (
            <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
              <div className="flex items-center space-x-2">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span className="text-sm font-medium text-green-700 dark:text-green-400">{uploadedFile}</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemove}
                className="h-6 w-6 p-0 hover:bg-red-100 dark:hover:bg-red-950/20"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ) : (
            <div className="text-center space-y-2">
              <div className="flex justify-center">
                {isUploading ? (
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                ) : (
                  <Upload className="h-8 w-8 text-muted-foreground" />
                )}
              </div>

              <div className="space-y-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg"
                >
                  {isUploading ? "Uploading..." : "Choose File"}
                </Button>
                <p className="text-xs text-muted-foreground">Max size: {formatFileSize(maxSize)}</p>
              </div>
            </div>
          )}

          {error && <p className="text-sm text-destructive bg-destructive/10 p-2 rounded-lg">{error}</p>}

          <input ref={fileInputRef} type="file" accept={accept} onChange={handleFileSelect} className="hidden" />
        </div>
      </CardContent>
    </Card>
  )
}
