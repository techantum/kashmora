"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import ImageUploader from "./ImageUploader";
import DynamicList from "./DynamicList";

export default function AboutWhyChooseUsEditor({
  value = {},
  onChange,
}: {
  value: any;
  onChange: (v: any) => void;
}) {
  const handleCardChange = (index: number, updatedItem: any) => {
    const newCards = [...(value.card || [])];
    newCards[index] = updatedItem;
    onChange({ ...value, card: newCards });
  };

  return (
    <Card className="border-border">
      <CardHeader className="border-b border-border">
        <CardTitle className="text-sm font-semibold text-foreground">
          Section 8: Why Choose Us
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 py-4 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-xs text-[#646464]">Badge Label</Label>
            <Input
              value={value.badge || ""}
              onChange={(e) => onChange({ ...value, badge: e.target.value })}
              placeholder="e.g. Uncompromised Quality"
            />
          </div>
          <div>
            <Label className="text-xs text-[#646464]">Section Title</Label>
            <Input
              value={value.title || ""}
              onChange={(e) => onChange({ ...value, title: e.target.value })}
              placeholder="e.g. Why Choose Us"
            />
          </div>
        </div>

        <div>
          <Label className="text-xs text-[#646464]">Section Description</Label>
          <Textarea
            value={value.description || ""}
            onChange={(e) => onChange({ ...value, description: e.target.value })}
            placeholder="e.g. We hold ourselves to the highest global standards..."
          />
        </div>

        <hr className="border-border/60 my-4" />

        <DynamicList
          title="Trust Cards Repeater"
          items={value.card || []}
          onChange={(items) => onChange({ ...value, card: items })}
          renderItem={(item, index) => (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-[#646464]">Card Title</Label>
                  <Input
                    value={item.title || ""}
                    onChange={(e) =>
                      handleCardChange(index, { ...item, title: e.target.value })
                    }
                    placeholder="e.g. 100% Wholesome"
                  />
                </div>
                <div>
                  <Label className="text-xs text-[#646464]">Card Description</Label>
                  <Input
                    value={item.description || ""}
                    onChange={(e) =>
                      handleCardChange(index, {
                        ...item,
                        description: e.target.value,
                      })
                    }
                    placeholder="e.g. Absolutely no cheap fillers..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-[#646464]">Card Badge Label</Label>
                  <Input
                    value={item.badge || ""}
                    onChange={(e) =>
                      handleCardChange(index, { ...item, badge: e.target.value })
                    }
                    placeholder="e.g. Pure"
                  />
                </div>
                <div>
                  <Label className="text-xs text-[#646464] block mb-1">Card Badge Icon</Label>
                  <ImageUploader
                    folder="cms/about-whychooseus"
                    value={item.badgeicon || ""}
                    onChange={(image) =>
                      handleCardChange(index, { ...item, badgeicon: image })
                    }
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs text-[#646464] block mb-1">Card Main Icon</Label>
                <ImageUploader
                  folder="cms/about-whychooseus"
                  value={item.icon || ""}
                  onChange={(image) =>
                    handleCardChange(index, { ...item, icon: image })
                  }
                />
              </div>
            </div>
          )}
        />
      </CardContent>
    </Card>
  );
}
