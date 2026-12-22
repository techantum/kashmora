"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import ImageUploader from "./ImageUploader"

export default function AboutJourneyEditor({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  return (
    <Card className="border-border">
      <CardHeader className=" border-b border-border">
        <CardTitle className="text-sm font-semibold text-foreground">Our Journey</CardTitle>
      </CardHeader>
      <CardContent className="px-4 space-y-4">
        <div>
          <Label className="text-xs text-[#646464]">Section Title</Label>
          <Input value={value.title || ""} onChange={(e) => onChange({ ...value, title: e.target.value })} placeholder="Enter section title" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label className="text-xs text-[#646464]">Description 1 (Max 250 chars)</Label>
            <Textarea maxLength={250} value={value.desc1 || ""} onChange={(e) => onChange({ ...value, desc1: e.target.value })} placeholder="Enter description" />
          </div>
          <div>
            <Label className="text-xs text-[#646464]">Description 2 (Max 250 chars)</Label>
            <Textarea maxLength={250} value={value.desc2 || ""} onChange={(e) => onChange({ ...value, desc2: e.target.value })} placeholder="Enter description" />
          </div>
        </div>
        <div>
          <Label className="text-xs text-[#646464] block mb-1">Media (image upload)</Label>
          <ImageUploader
            folder="cms/about-journey"
            value={value.mediaUrl || ""}
            onChange={(mediaUrl) => onChange({ ...value, mediaUrl })}
            className="w-full max-w-xs"
          />
        </div>
      </CardContent>
    </Card>
  )
}
