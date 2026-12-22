"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import ImageUploader from "./ImageUploader";

export default function AboutFarmToPlateEditor({
  value = {},
  onChange,
}: {
  value: any;
  onChange: (v: any) => void;
}) {
  return (
    <Card className="border-border">
      <CardHeader className="border-b border-border">
        <CardTitle className="text-sm font-semibold text-foreground">
          Section 4: From Farm to Plate
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 py-4 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-xs text-[#646464]">Badge Label</Label>
            <Input
              value={value.badge || ""}
              onChange={(e) => onChange({ ...value, badge: e.target.value })}
              placeholder="e.g. Sourcing & Standards"
            />
          </div>
          <div>
            <Label className="text-xs text-[#646464]">Farm to Plate Title</Label>
            <Input
              value={value.title || ""}
              onChange={(e) => onChange({ ...value, title: e.target.value })}
              placeholder="e.g. From Farm to Plate"
            />
          </div>
        </div>

        {/* Dynamic Multiple Paragraphs Array Editor */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold text-[#646464]">Descriptions</Label>
            <button
              type="button"
              onClick={() => {
                const arr = [...(value.description || [])];
                arr.push("");
                onChange({ ...value, description: arr });
              }}
              className="text-xs text-foreground hover:underline font-semibold cursor-pointer"
            >
              + Add Description
            </button>
          </div>
          {(!value.description || value.description.length === 0) ? (
            <p className="text-xs text-gray-400 italic">No descriptions. Click "+ Add Description" to add one.</p>
          ) : (
            <div className="space-y-3">
              {value.description.map((desc: string, idx: number) => (
                <div key={idx} className="flex gap-2 items-start bg-blush/40 p-2.5 rounded-xl border border-border/30">
                  <span className="text-xs font-mono font-bold mt-2 text-foreground">#{idx + 1}</span>
                  <Textarea
                    value={desc}
                    onChange={(e) => {
                      const arr = [...(value.description || [])];
                      arr[idx] = e.target.value;
                      onChange({ ...value, description: arr });
                    }}
                    placeholder={`Enter description paragraph ${idx + 1} text...`}
                    className="text-sm min-h-[70px] flex-grow bg-white border-border"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const arr = value.description.filter((_: any, i: number) => i !== idx);
                      onChange({ ...value, description: arr });
                    }}
                    className="text-xs text-red-500 hover:underline mt-2 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dynamic Bullet Points Array Editor */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold text-[#646464]">Bullet Points</Label>
            <button
              type="button"
              onClick={() => {
                const arr = [...(value.points || [])];
                arr.push("");
                onChange({ ...value, points: arr });
              }}
              className="text-xs text-foreground hover:underline font-semibold cursor-pointer"
            >
              + Add Bullet Point
            </button>
          </div>
          {(!value.points || value.points.length === 0) ? (
            <p className="text-xs text-gray-400 italic">No bullet points. Click "+ Add Bullet Point" to add one.</p>
          ) : (
            <div className="space-y-3">
              {value.points.map((point: string, idx: number) => (
                <div key={idx} className="flex gap-2 items-center bg-blush/40 p-2 rounded-xl border border-border/30">
                  <span className="text-xs font-mono font-bold text-foreground">#{idx + 1}</span>
                  <Input
                    value={point}
                    onChange={(e) => {
                      const arr = [...(value.points || [])];
                      arr[idx] = e.target.value;
                      onChange({ ...value, points: arr });
                    }}
                    placeholder={`Enter bullet point ${idx + 1} text...`}
                    className="text-sm flex-grow bg-white border-border"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const arr = value.points.filter((_: any, i: number) => i !== idx);
                      onChange({ ...value, points: arr });
                    }}
                    className="text-xs text-red-500 hover:underline cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <hr className="border-border/60 pt-2" />

        <div>
          <Label className="text-xs text-[#646464] block mb-1">
            Section Image
          </Label>
          <ImageUploader
            folder="cms/about-farmtoplate"
            value={value.image || ""}
            onChange={(img) => onChange({ ...value, image: img })}
          />
        </div>
      </CardContent>
    </Card>
  );
}
