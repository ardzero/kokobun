import * as React from "react";
import imageCompression from "browser-image-compression";
import { Upload, Download, X, Loader2, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { cn, formatFileSize, calculateReduction } from "@/lib/utils";

interface ProcessedImage {
	id: string;
	originalFile: File;
	originalSize: number;
	processedFile: File | null;
	processedSize: number;
	originalUrl: string;
	processedUrl: string;
	processing: boolean;
	error?: string;
}

export function ImageConverter() {
	const [images, setImages] = React.useState<ProcessedImage[]>([]);
	const [isDragging, setIsDragging] = React.useState(false);
	const fileInputRef = React.useRef<HTMLInputElement>(null);

	// Options
	const [width, setWidth] = React.useState<number | undefined>(undefined);
	const [height, setHeight] = React.useState<number | undefined>(undefined);
	const [maintainAspectRatio, setMaintainAspectRatio] = React.useState(true);
	const [quality, setQuality] = React.useState(80);
	const [convertToWebp, setConvertToWebp] = React.useState(false);
	const [webpQuality, setWebpQuality] = React.useState(80);

	const handleFileSelect = (files: FileList | null) => {
		if (!files || files.length === 0) return;

		const newImages: ProcessedImage[] = Array.from(files).map((file) => {
			if (!file.type.startsWith("image/")) {
				return {
					id: Math.random().toString(36).substring(7),
					originalFile: file,
					originalSize: file.size,
					processedFile: null,
					processedSize: 0,
					originalUrl: "",
					processedUrl: "",
					processing: false,
					error: "Invalid file type. Please select an image file.",
				};
			}

			return {
				id: Math.random().toString(36).substring(7),
				originalFile: file,
				originalSize: file.size,
				processedFile: null,
				processedSize: 0,
				originalUrl: URL.createObjectURL(file),
				processedUrl: "",
				processing: false,
			};
		});

		setImages((prev) => [...prev, ...newImages]);
	};

	const handleDragOver = (e: React.DragEvent) => {
		e.preventDefault();
		setIsDragging(true);
	};

	const handleDragLeave = (e: React.DragEvent) => {
		e.preventDefault();
		setIsDragging(false);
	};

	const handleDrop = (e: React.DragEvent) => {
		e.preventDefault();
		setIsDragging(false);
		handleFileSelect(e.dataTransfer.files);
	};

	const processImage = async (image: ProcessedImage): Promise<File> => {
		// First, load the image to get its dimensions
		const img = new Image();
		const imgUrl = URL.createObjectURL(image.originalFile);

		await new Promise<void>((resolve, reject) => {
			img.onload = () => resolve();
			img.onerror = () => reject(new Error("Failed to load image"));
			img.src = imgUrl;
		});

		const originalWidth = img.width;
		const originalHeight = img.height;

		// Calculate target dimensions
		let targetWidth = originalWidth;
		let targetHeight = originalHeight;

		if (width || height) {
			if (maintainAspectRatio) {
				const maxDimension = Math.max(width || 0, height || 0);
				const aspectRatio = originalWidth / originalHeight;
				if (originalWidth > originalHeight) {
					targetWidth = maxDimension;
					targetHeight = maxDimension / aspectRatio;
				} else {
					targetHeight = maxDimension;
					targetWidth = maxDimension * aspectRatio;
				}
			} else {
				targetWidth = width || originalWidth;
				targetHeight = height || originalHeight;
			}
		}

		// Use Canvas API for exact dimensions or WebP conversion
		const needsCanvas =
			(!maintainAspectRatio && (width || height)) || convertToWebp;

		if (needsCanvas) {
			return new Promise((resolve, reject) => {
				const canvas = document.createElement("canvas");
				canvas.width = targetWidth;
				canvas.height = targetHeight;
				const ctx = canvas.getContext("2d");
				if (!ctx) {
					reject(new Error("Failed to get canvas context"));
					return;
				}
				ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

				const outputType = convertToWebp
					? "image/webp"
					: image.originalFile.type;
				const outputQuality = convertToWebp ? webpQuality / 100 : quality / 100;

				canvas.toBlob(
					(blob) => {
						URL.revokeObjectURL(imgUrl);
						if (blob) {
							const extension = convertToWebp
								? ".webp"
								: image.originalFile.name.match(/\.[^/.]+$/)?.[0] || "";
							const fileName =
								image.originalFile.name.replace(/\.[^/.]+$/, "") + extension;
							const file = new File([blob], fileName, { type: outputType });
							resolve(file);
						} else {
							reject(new Error("Failed to process image"));
						}
					},
					outputType,
					outputQuality,
				);
			});
		}

		// Use browser-image-compression for simple resize with aspect ratio
		const options: any = {
			maxSizeMB: 1,
			useWebWorker: true,
			quality: quality / 100,
		};

		if (width || height) {
			options.maxWidthOrHeight = Math.max(targetWidth, targetHeight);
		}

		const compressedFile = await imageCompression(image.originalFile, options);
		URL.revokeObjectURL(imgUrl);
		return compressedFile;
	};

	const processAllImages = async () => {
		const imagesToProcess = images.filter(
			(img) => !img.processing && !img.error,
		);

		for (const image of imagesToProcess) {
			setImages((prev) =>
				prev.map((img) =>
					img.id === image.id ? { ...img, processing: true } : img,
				),
			);

			try {
				const processedFile = await processImage(image);
				const processedUrl = URL.createObjectURL(processedFile);

				setImages((prev) =>
					prev.map((img) =>
						img.id === image.id
							? {
									...img,
									processedFile,
									processedSize: processedFile.size,
									processedUrl,
									processing: false,
								}
							: img,
					),
				);
			} catch (error) {
				setImages((prev) =>
					prev.map((img) =>
						img.id === image.id
							? {
									...img,
									processing: false,
									error:
										error instanceof Error
											? error.message
											: "Failed to process image",
								}
							: img,
					),
				);
			}
		}
	};

	const removeImage = (id: string) => {
		setImages((prev) => {
			const image = prev.find((img) => img.id === id);
			if (image) {
				URL.revokeObjectURL(image.originalUrl);
				if (image.processedUrl) {
					URL.revokeObjectURL(image.processedUrl);
				}
			}
			return prev.filter((img) => img.id !== id);
		});
	};

	const downloadImage = (image: ProcessedImage) => {
		if (!image.processedFile) return;

		const url = URL.createObjectURL(image.processedFile);
		const a = document.createElement("a");
		a.href = url;
		a.download = image.processedFile.name;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		// Delay URL revocation to allow browser to initiate download
		// Downloads are asynchronous, so we need to wait before revoking
		setTimeout(() => {
			URL.revokeObjectURL(url);
		}, 100);
	};

	const downloadAll = () => {
		// Add small delay between downloads to prevent URL revocation conflicts
		images.forEach((image, index) => {
			if (image.processedFile) {
				setTimeout(() => {
					downloadImage(image);
				}, index * 150); // Stagger downloads by 150ms
			}
		});
	};

	// Use ref to track current images for cleanup
	const imagesRef = React.useRef(images);
	React.useEffect(() => {
		imagesRef.current = images;
	}, [images]);

	React.useEffect(() => {
		return () => {
			// Cleanup all object URLs on unmount using the ref
			imagesRef.current.forEach((image) => {
				URL.revokeObjectURL(image.originalUrl);
				if (image.processedUrl) {
					URL.revokeObjectURL(image.processedUrl);
				}
			});
		};
	}, []);

	const hasProcessedImages = images.some((img) => img.processedFile);

	return (
		<div className="container mx-auto max-w-7xl space-y-6 p-4 md:p-6">
			<div className="space-y-2">
				<h1 className="text-3xl font-bold">Image Converter & Optimizer</h1>
				<p className="text-muted-foreground">
					Resize, optimize, and convert images to WebP format - all client-side
				</p>
			</div>

			<div className="grid gap-6 md:grid-cols-[1fr_400px]">
				{/* Main Content */}
				<div className="space-y-6">
					{/* Upload Area */}
					<Card>
						<CardHeader>
							<CardTitle>Upload Images</CardTitle>
							<CardDescription>
								Drag and drop images or click to select
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div
								onDragOver={handleDragOver}
								onDragLeave={handleDragLeave}
								onDrop={handleDrop}
								className={cn(
									"cursor-pointer rounded-lg border-2 border-dashed p-12 text-center transition-colors",
									isDragging
										? "border-primary bg-primary/5"
										: "border-muted-foreground/25 hover:border-primary/50",
								)}
								onClick={() => fileInputRef.current?.click()}
							>
								<input
									ref={fileInputRef}
									type="file"
									multiple
									accept="image/*"
									className="hidden"
									onChange={(e) => handleFileSelect(e.target.files)}
								/>
								<Upload className="mx-auto mb-4 size-12 text-muted-foreground" />
								<p className="mb-2 text-lg font-medium">
									Drop images here or click to browse
								</p>
								<p className="text-sm text-muted-foreground">
									Supports JPEG, PNG, WebP and other image formats
								</p>
							</div>
						</CardContent>
					</Card>

					{/* Images Grid */}
					{images.length > 0 && (
						<div className="space-y-4">
							<div className="flex items-center justify-between">
								<h2 className="text-xl font-semibold">
									Images ({images.length})
								</h2>
								{hasProcessedImages && (
									<Button onClick={downloadAll} variant="outline">
										<Download className="mr-2 size-4" />
										Download All
									</Button>
								)}
							</div>
							<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
								{images.map((image) => (
									<Card key={image.id}>
										<CardHeader className="pb-3">
											<div className="flex items-start justify-between">
												<div className="min-w-0 flex-1">
													<CardTitle className="truncate text-sm">
														{image.originalFile.name}
													</CardTitle>
												</div>
												<Button
													variant="ghost"
													size="icon-sm"
													onClick={() => removeImage(image.id)}
													className="shrink-0"
												>
													<X className="size-4" />
												</Button>
											</div>
										</CardHeader>
										<CardContent className="space-y-4">
											{image.error ? (
												<div className="text-sm text-destructive">
													{image.error}
												</div>
											) : (
												<>
													<div className="grid grid-cols-2 gap-2">
														<div className="space-y-1">
															<p className="text-xs text-muted-foreground">
																Original
															</p>
															{image.originalUrl && (
																<img
																	src={image.originalUrl}
																	alt="Original"
																	className="h-32 w-full rounded border object-cover"
																/>
															)}
															<p className="text-xs font-medium">
																{formatFileSize(image.originalSize)}
															</p>
														</div>
														<div className="space-y-1">
															<p className="text-xs text-muted-foreground">
																Processed
															</p>
															{image.processing ? (
																<div className="flex h-32 w-full items-center justify-center rounded border bg-muted">
																	<Loader2 className="size-6 animate-spin text-muted-foreground" />
																</div>
															) : image.processedUrl ? (
																<>
																	<img
																		src={image.processedUrl}
																		alt="Processed"
																		className="h-32 w-full rounded border object-cover"
																	/>
																	<div className="flex items-center justify-between">
																		<p className="text-xs font-medium">
																			{formatFileSize(image.processedSize)}
																		</p>
																		{image.processedSize > 0 && (
																			<p className="text-xs font-medium text-green-600 dark:text-green-400">
																				-
																				{calculateReduction(
																					image.originalSize,
																					image.processedSize,
																				)}
																				%
																			</p>
																		)}
																	</div>
																</>
															) : (
																<div className="flex h-32 w-full items-center justify-center rounded border bg-muted">
																	<ImageIcon className="size-6 text-muted-foreground" />
																</div>
															)}
														</div>
													</div>
													{image.processedFile && (
														<Button
															onClick={() => downloadImage(image)}
															className="w-full"
															size="sm"
														>
															<Download className="mr-2 size-4" />
															Download
														</Button>
													)}
												</>
											)}
										</CardContent>
									</Card>
								))}
							</div>
						</div>
					)}
				</div>

				{/* Options Sidebar */}
				<div className="space-y-6">
					<Card>
						<CardHeader>
							<CardTitle>Options</CardTitle>
							<CardDescription>
								Configure resize, quality, and conversion settings
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-6">
							{/* Resize Options */}
							<div className="space-y-4">
								<div>
									<Label className="text-base font-semibold">Resize</Label>
									<p className="mb-4 text-sm text-muted-foreground">
										Set dimensions to resize images
									</p>
								</div>
								<div className="grid grid-cols-2 gap-4">
									<div className="space-y-2">
										<Label htmlFor="width">Width (px)</Label>
										<Input
											id="width"
											type="number"
											placeholder="Auto"
											value={width || ""}
											onChange={(e) =>
												setWidth(
													e.target.value ? Number(e.target.value) : undefined,
												)
											}
											min={1}
										/>
									</div>
									<div className="space-y-2">
										<Label htmlFor="height">Height (px)</Label>
										<Input
											id="height"
											type="number"
											placeholder="Auto"
											value={height || ""}
											onChange={(e) =>
												setHeight(
													e.target.value ? Number(e.target.value) : undefined,
												)
											}
											min={1}
										/>
									</div>
								</div>
								<div className="flex items-center space-x-2">
									<input
										type="checkbox"
										id="aspect-ratio"
										checked={maintainAspectRatio}
										onChange={(e) => setMaintainAspectRatio(e.target.checked)}
										className="rounded border-gray-300"
									/>
									<Label htmlFor="aspect-ratio" className="cursor-pointer">
										Maintain aspect ratio
									</Label>
								</div>
							</div>

							{/* Quality Options */}
							<div className="space-y-4">
								<div>
									<Label className="text-base font-semibold">Quality</Label>
									<p className="mb-4 text-sm text-muted-foreground">
										Adjust compression quality (0-100)
									</p>
								</div>
								<div className="space-y-2">
									<div className="flex items-center justify-between">
										<Label>Quality: {quality}%</Label>
									</div>
									<Slider
										value={[quality]}
										onValueChange={(value) => setQuality(value[0])}
										min={1}
										max={100}
										step={1}
									/>
								</div>
							</div>

							{/* Convert to WebP */}
							<div className="space-y-4">
								<div className="flex items-center space-x-2">
									<input
										type="checkbox"
										id="convert-webp"
										checked={convertToWebp}
										onChange={(e) => setConvertToWebp(e.target.checked)}
										className="rounded border-gray-300"
									/>
									<Label htmlFor="convert-webp" className="cursor-pointer">
										Convert to WebP
									</Label>
								</div>
								{convertToWebp && (
									<div className="space-y-2 pl-6">
										<div className="flex items-center justify-between">
											<Label>WebP Quality: {webpQuality}%</Label>
										</div>
										<Slider
											value={[webpQuality]}
											onValueChange={(value) => setWebpQuality(value[0])}
											min={1}
											max={100}
											step={1}
										/>
									</div>
								)}
							</div>

							{/* Process Button */}
							<Button
								onClick={processAllImages}
								className="w-full"
								disabled={
									images.length === 0 ||
									images.every((img) => img.processing || img.error)
								}
							>
								{images.some((img) => img.processing) ? (
									<>
										<Loader2 className="mr-2 size-4 animate-spin" />
										Processing...
									</>
								) : (
									"Process Images"
								)}
							</Button>
						</CardContent>
					</Card>
				</div>
			</div>
		</div>
	);
}
